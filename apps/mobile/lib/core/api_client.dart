import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import 'api_error.dart';
import 'cookie_store.dart';

typedef Json = Map<String, dynamic>;

/// 백엔드 API 호출. 액세스 토큰은 메모리에만 두고, 401이면 리프레시 쿠키로 한 번 새로 받아 다시 보낸다.
class ApiClient {
  ApiClient({
    required this.baseUrl,
    required this._http,
    required this._cookies,
    this.managesCookies = true,
  });

  final String baseUrl;
  final http.Client _http;
  final CookieStore _cookies;

  /// false면 쿠키를 브라우저가 맡는다.
  final bool managesCookies;

  static const _timeout = Duration(seconds: 20);

  /// 액세스 토큰. 로그인, 리프레시, 로그아웃 때 바뀐다.
  final accessToken = ValueNotifier<String?>(null);

  /// 서버의 데이터를 바꾼 횟수. 목록 화면은 이 값을 보고 다시 불러온다.
  final mutations = ValueNotifier<int>(0);

  Future<http.Response> _send(
    String method,
    String path, {
    Map<String, Object?> query = const {},
    Object? body,
    String? token,
  }) async {
    final params = {
      for (final MapEntry(:key, :value) in query.entries)
        if (value != null) key: '$value',
    };
    final uri = Uri.parse('$baseUrl$path')
        .replace(queryParameters: params.isEmpty ? null : params);
    final request = http.Request(method, uri)
      ..headers['Accept'] = 'application/json';
    if (body != null) {
      request
        ..headers['Content-Type'] = 'application/json'
        ..bodyBytes = utf8.encode(jsonEncode(body));
    }
    if (token != null) request.headers['Authorization'] = 'Bearer $token';
    if (managesCookies) await _attachCookies(request, path);

    final http.Response response;
    try {
      response = await http.Response.fromStream(
        await _http.send(request).timeout(_timeout),
      ).timeout(_timeout);
    } on TimeoutException {
      throw const NetworkException();
    } on http.ClientException {
      throw const NetworkException();
    }
    if (managesCookies) await _storeCookies(response);
    return response;
  }

  /// 서버가 정한 경로에만 쿠키를 보낸다: refresh_token은 /auth/refresh, oauth_state는 /auth.
  Future<void> _attachCookies(http.Request request, String path) async {
    final name = path == '/auth/refresh'
        ? 'refresh_token'
        : path.endsWith('/google/callback')
        ? 'oauth_state'
        : null;
    if (name == null) return;
    final value = await _cookies.read(name);
    if (value != null) request.headers['Cookie'] = '$name=$value';
  }

  static final _setCookie = RegExp(
    r'(?:^|,\s*)(refresh_token|oauth_state)=([^;,]*)',
  );

  Future<void> _storeCookies(http.Response response) async {
    final header = response.headers['set-cookie'];
    if (header == null) return;
    for (final match in _setCookie.allMatches(header)) {
      final value = match[2]!;
      if (value.isEmpty) {
        await _cookies.delete(match[1]!);
      } else {
        await _cookies.write(match[1]!, value);
      }
    }
  }

  static ApiException _errorOf(http.Response response) {
    try {
      final data = jsonDecode(utf8.decode(response.bodyBytes));
      if (data case {'message': final String message}) {
        return ApiException(response.statusCode, [message]);
      }
      if (data case {'message': final List<dynamic> messages}) {
        return ApiException(
          response.statusCode,
          messages.whereType<String>().toList(),
        );
      }
    } on FormatException {
      // 본문이 JSON이 아니면 상태 코드만 남긴다.
    }
    return ApiException(response.statusCode);
  }

  static dynamic _parse(http.Response response) =>
      response.bodyBytes.isEmpty ||
          response.statusCode == 204 ||
          response.statusCode == 202
      ? null
      : jsonDecode(utf8.decode(response.bodyBytes));

  static bool _ok(http.Response response) =>
      response.statusCode >= 200 && response.statusCode < 300;

  Future<String?>? _refreshing;

  /// 리프레시 쿠키로 새 액세스 토큰을 받는다. 동시에 여러 번 불려도 요청은 한 번만 보낸다.
  /// 서버가 거절하면 로그아웃된 것으로 보고 null을 돌려준다. 연결이 안 되면
  /// 로그인은 그대로 두고 [NetworkException]을 던진다.
  Future<String?> refresh() =>
      _refreshing ??= _refresh().whenComplete(() => _refreshing = null);

  Future<String?> _refresh() async {
    if (managesCookies && await _cookies.read('refresh_token') == null) {
      accessToken.value = null;
      return null;
    }
    final response = await _send('POST', '/auth/refresh');
    if (response.statusCode >= 500) throw _errorOf(response);
    if (!_ok(response)) {
      await _cookies.delete('refresh_token');
      accessToken.value = null;
      return null;
    }
    return accessToken.value =
        (_parse(response) as Json)['accessToken'] as String;
  }

  /// [auth]가 false면 토큰 없이 보낸다 (로그인 전 API).
  Future<dynamic> request(
    String method,
    String path, {
    Map<String, Object?> query = const {},
    Object? body,
    bool auth = true,
  }) async {
    if (auth && accessToken.value == null) throw const ApiException(401);
    Future<http.Response> send(String? token) =>
        _send(method, path, query: query, body: body, token: token);

    var response = await send(auth ? accessToken.value : null);
    if (auth && response.statusCode == 401) {
      final token = await refresh();
      if (token == null) throw _errorOf(response);
      response = await send(token);
    }
    if (!_ok(response)) throw _errorOf(response);
    if (method != 'GET' && !path.startsWith('/auth/')) mutations.value++;
    return _parse(response);
  }

  Future<dynamic> get(
    String path, {
    Map<String, Object?> query = const {},
    bool auth = true,
  }) => request('GET', path, query: query, auth: auth);

  Future<dynamic> post(String path, [Object? body]) =>
      request('POST', path, body: body);

  /// 목록 API를 끝까지 넘겨 모두 받는다. 한 번에 100개씩.
  Future<List<Json>> listAll(
    String path, [
    Map<String, Object?> query = const {},
  ]) async {
    final items = <Json>[];
    for (var page = 1; ; page++) {
      final result = await get(
        path,
        query: {...query, 'page': page, 'pageSize': 100},
      ) as Json;
      final batch = (result['items'] as List).cast<Json>();
      items.addAll(batch);
      if (batch.isEmpty || items.length >= (result['total'] as int)) {
        return items;
      }
    }
  }

  /// 로그아웃: 기기에 남은 쿠키와 토큰을 지운다.
  Future<void> forget() async {
    await _cookies.delete('refresh_token');
    accessToken.value = null;
  }
}
