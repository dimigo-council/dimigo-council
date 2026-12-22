import 'dart:convert';

import 'package:dimigo_council/core/api_client.dart';
import 'package:dimigo_council/core/api_error.dart';
import 'package:dimigo_council/core/cookie_store.dart';
import 'package:dimigo_council/core/format.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

http.Response _json(Object body, [int status = 200, String? cookie]) =>
    http.Response(
      jsonEncode(body),
      status,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'set-cookie': ?cookie,
      },
    );

void main() {
  test('401이면 리프레시를 한 번만 하고 다시 보낸다', () async {
    var refreshes = 0;
    final cookies = MemoryCookieStore();
    await cookies.write('refresh_token', 'old');
    final api = ApiClient(
      baseUrl: 'http://api.invalid',
      cookies: cookies,
      http: MockClient((request) async {
        if (request.url.path == '/auth/refresh') {
          refreshes++;
          expect(request.headers['Cookie'], 'refresh_token=old');
          return _json(
            {'accessToken': 'new'},
            200,
            'refresh_token=next; Path=/auth/refresh; HttpOnly',
          );
        }
        // 리프레시 쿠키는 다른 요청에 싣지 않는다.
        expect(request.headers['Cookie'], isNull);
        return request.headers['Authorization'] == 'Bearer new'
            ? _json({'ok': true})
            : _json({'message': '만료'}, 401);
      }),
    )..accessToken.value = 'expired';

    final results = await Future.wait([api.get('/a'), api.get('/b')]);
    expect(results, everyElement({'ok': true}));
    expect(refreshes, 1);
    expect(await cookies.read('refresh_token'), 'next');
  });

  test('리프레시도 거절되면 로그아웃된다', () async {
    final cookies = MemoryCookieStore();
    await cookies.write('refresh_token', 'old');
    final api = ApiClient(
      baseUrl: 'http://api.invalid',
      cookies: cookies,
      http: MockClient((_) async => _json({'message': '만료'}, 401)),
    )..accessToken.value = 'expired';
    await expectLater(
      api.get('/a'),
      throwsA(isA<ApiException>().having((it) => it.status, 'status', 401)),
    );
    expect(api.accessToken.value, isNull);
    expect(await cookies.read('refresh_token'), isNull);
  });

  test('연결이 안 되면 로그인은 그대로 둔다', () async {
    final cookies = MemoryCookieStore();
    await cookies.write('refresh_token', 'old');
    final api = ApiClient(
      baseUrl: 'http://api.invalid',
      cookies: cookies,
      http: MockClient((_) async => throw http.ClientException('offline')),
    );
    await expectLater(api.refresh(), throwsA(isA<NetworkException>()));
    expect(await cookies.read('refresh_token'), 'old');
  });

  test('목록을 끝까지 받는다', () async {
    final api = ApiClient(
      baseUrl: 'http://api.invalid',
      cookies: MemoryCookieStore(),
      http: MockClient((request) async {
        final page = int.parse(request.url.queryParameters['page']!);
        return _json({
          'items': [
            for (var i = 0; i < (page == 1 ? 100 : 5); i++) {'id': i},
          ],
          'total': 105,
        });
      }),
    )..accessToken.value = 'token';
    expect(await api.listAll('/rows'), hasLength(105));
  });

  test('날짜와 조사', () {
    expect(shortDate(DateTime(2026, 3, 5)), '03.05');
    expect(dayDiff(DateTime(2026, 2, 28, 23), DateTime(2026, 3, 1, 1)), 1);
    expect(withIGa('문세희'), '문세희가');
    expect(withIGa('박성현'), '박성현이');
    expect(activityNo(24), '#024');
  });
}
