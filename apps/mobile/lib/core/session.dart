import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';

import 'api_client.dart';
import 'api_error.dart';

/// 권한 비트 (백엔드 users.permissions)
abstract final class Permission {
  static const admin = 1;
  static const council = 4;
}

/// 로그인한 사용자. 화면은 이 모양만 쓴다.
@immutable
class Session {
  const Session({
    required this.id,
    required this.email,
    required this.name,
    required this.affiliation,
    required this.onboarded,
    required this.isCouncil,
    required this.isAdmin,
    this.councilRole = '학생회',
    this.department,
  });

  /// 액세스 토큰에 담긴 사용자
  factory Session.fromUser(Json user) {
    final email = user['email'] as String;
    final grade = user['grade'] as int?;
    final klass = user['class'] as int?;
    final permissions = user['permissions'] as int;
    return Session(
      id: user['id'] as String,
      email: email,
      name: user['name'] as String? ?? email.split('@').first,
      affiliation: classLabel(grade, klass) ?? email,
      onboarded: user['onboardingCompletedAt'] != null,
      isCouncil: permissions & Permission.council != 0,
      isAdmin: permissions & Permission.admin != 0,
    );
  }

  final String id;
  final String email;
  final String name;

  /// 소속 (예: 2학년 5반)
  final String affiliation;

  /// 회원가입 정보 입력을 마쳤는지
  final bool onboarded;
  final bool isCouncil;
  final bool isAdmin;

  /// 학생회 직책 (예: IT부 부장)
  final String councilRole;
  final String? department;

  Session withCouncil({required String role, String? department}) => Session(
    id: id,
    email: email,
    name: name,
    affiliation: affiliation,
    onboarded: onboarded,
    isCouncil: isCouncil,
    isAdmin: isAdmin,
    councilRole: role,
    department: department,
  );
}

/// 예: 2학년 3반. 학년이 없으면 null
String? classLabel(int? grade, int? klass) => grade == null
    ? null
    : klass == null
    ? '$grade학년'
    : '$grade학년 $klass반';

/// 로그인 상태. 토큰이 바뀌면 함께 바뀌고, 라우터가 이것을 보고 화면을 옮긴다.
class SessionController extends ChangeNotifier {
  SessionController(this._api) {
    _api.accessToken.addListener(_onToken);
  }

  final ApiClient _api;
  Session? _current;

  Session? get current => _current;

  void _onToken() {
    final token = _api.accessToken.value;
    final user = token == null ? null : _decode(token);
    var next = user == null ? null : Session.fromUser(user);
    final previous = _current;
    if (next != null && next.isCouncil && previous?.id == next.id) {
      next = next.withCouncil(
        role: previous!.councilRole,
        department: previous.department,
      );
    }
    _current = next;
    notifyListeners();
  }

  static Json? _decode(String token) {
    try {
      final payload = base64Url.normalize(token.split('.')[1]);
      final data = jsonDecode(utf8.decode(base64Url.decode(payload))) as Json;
      return data['user'] as Json?;
    } on Object {
      // 토큰을 읽지 못하면 로그인하지 않은 것으로 본다.
      return null;
    }
  }

  /// 토큰을 받은 뒤 (로그인, 가입)
  Future<Session?> start(String accessToken) async {
    _api.accessToken.value = accessToken;
    await _loadCouncilProfile();
    return _current;
  }

  /// 앱을 열 때 저장한 쿠키로 로그인 상태를 되살린다. 연결이 안 되면 던진다.
  Future<void> restore() async {
    if (await _api.refresh() != null) await _loadCouncilProfile();
  }

  /// 학생회 임원이면 소속 부서와 직책을 구성원 목록에서 찾아 붙인다.
  Future<void> _loadCouncilProfile() async {
    final session = _current;
    if (session == null || !session.isCouncil || !session.onboarded) return;
    try {
      final members = await _api.listAll('/members');
      final me = members.where((row) => row['id'] == session.id).firstOrNull;
      if (me == null || _current?.id != session.id) return;
      final department = (me['department'] as Json?)?['name'] as String?;
      final position =
          me['position'] as String? ??
          (me['role'] == 'head'
              ? '부장'
              : department != null
              ? '부원'
              : null);
      final role = [?department, ?position].join(' ');
      _current = _current!.withCouncil(
        role: role.isEmpty ? '학생회' : role,
        department: department,
      );
      notifyListeners();
    } on Exception {
      // 직책은 표시용이라 못 받아도 그대로 쓴다.
    }
  }

  Future<void> logout() async {
    try {
      await _api.post('/auth/logout');
    } on ApiException {
      // 서버 세션이 이미 없어도 앱에서는 로그아웃한다.
    } on NetworkException {
      // 연결이 없어도 기기에서는 로그아웃한다.
    }
    await _api.forget();
  }

  @override
  void dispose() {
    _api.accessToken.removeListener(_onToken);
    super.dispose();
  }
}
