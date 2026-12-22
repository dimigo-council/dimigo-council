import '../../core/api_client.dart';
import '../../core/services.dart';
import '../../core/session.dart';

/// 구성원·부서 API (백엔드 /members, /departments, /admin/users)

class DepartmentRef {
  const DepartmentRef(this.id, this.name);

  DepartmentRef.fromJson(Json json)
    : this(json['id'] as int, json['name'] as String);

  static DepartmentRef? orNull(Object? json) =>
      json == null ? null : DepartmentRef.fromJson(json as Json);

  final int id;
  final String name;
}

/// 부서 안 역할. head(부서장)는 권한 '부서 관리', member(부서원)는 '일반'으로 보인다.
enum DepartmentRole {
  member('부서원'),
  head('부서장');

  const DepartmentRole(this.label);

  final String label;
}

class Member {
  Member.fromJson(Json json)
    : id = json['id'] as String,
      email = json['email'] as String,
      name = json['name'] as String? ?? (json['email'] as String).split('@')[0],
      classText =
          classLabel(json['grade'] as int?, json['class'] as int?) ?? '',
      department = DepartmentRef.orNull(json['department']),
      role = DepartmentRole.values.asNameMap()[json['role']],
      customPosition = json['position'] as String?,
      permission = json['permission'] as String,
      isAdmin = json['isAdmin'] as bool? ?? false,
      isCouncil = json['isStudentCouncil'] as bool? ?? true;

  final String id;
  final String email;
  final String name;

  /// 예: 2학년 3반. 없으면 빈 문자열
  final String classText;
  final DepartmentRef? department;
  final DepartmentRole? role;

  /// 따로 정한 직책
  final String? customPosition;

  /// 관리자, 부서 관리, 일반
  final String permission;

  /* 관리자 화면에서만 온다 */
  final bool isAdmin;
  final bool isCouncil;

  /// 회장, 부장, 부원 등. 따로 정한 직책이 없으면 부장·부원으로 보인다.
  String get position =>
      customPosition ??
      (role == DepartmentRole.head
          ? '부장'
          : department != null
          ? '부원'
          : '');

  /// 고르는 목록에서: 김호태 (IT부)
  String get label => department == null ? name : '$name (${department!.name})';
}

/// 학생회 임원 목록 (학생회만)
Future<List<Member>> listMembers() async =>
    (await api.listAll('/members')).map(Member.fromJson).toList();

Future<List<DepartmentRef>> listDepartments() async => [
  for (final row in await api.get('/departments') as List)
    DepartmentRef.fromJson(row as Json),
];

/* ---------- 관리자 (isAdmin) ---------- */

Future<List<Member>> listCouncilUsers() async => (await api.listAll(
  '/admin/users',
  {'council': true},
)).map(Member.fromJson).toList();

/// 가입을 마친 모든 사용자 가운데 이름·이메일로 찾는다. 한 번에 100명까지.
Future<({List<Member> users, int total})> searchUsers(String search) async {
  final result = await api.get(
    '/admin/users',
    query: {'search': search.isEmpty ? null : search, 'pageSize': 100},
  ) as Json;
  return (
    users: [
      for (final row in result['items'] as List) Member.fromJson(row as Json),
    ],
    total: result['total'] as int,
  );
}

Future<void> setCouncil(String userId, bool isStudentCouncil) => api.request(
  'PUT',
  '/members/$userId/council',
  body: {'isStudentCouncil': isStudentCouncil},
);

Future<void> assignDepartment(
  String userId, {
  required int departmentId,
  required DepartmentRole role,
  required String? position,
}) => api.request(
  'PUT',
  '/members/$userId/department',
  body: {'departmentId': departmentId, 'role': role.name, 'position': position},
);

Future<void> removeFromDepartment(String userId) =>
    api.request('DELETE', '/members/$userId/department');

Future<void> createDepartment(String name) =>
    api.post('/departments', {'name': name});

Future<void> renameDepartment(int id, String name) =>
    api.request('PATCH', '/departments/$id', body: {'name': name});

Future<void> deleteDepartment(int id) =>
    api.request('DELETE', '/departments/$id');
