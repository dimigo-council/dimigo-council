import '../../core/api_client.dart';
import '../../core/api_error.dart';
import '../../core/format.dart';
import '../../core/services.dart';
import '../members/members_api.dart';

/// 활동 API (백엔드 /activities). 공개 범위 거르기는 서버가 한다:
/// 학생에게는 전체 공개 활동만 오고, 학생회 활동은 404다.

const activityStatuses = ['검토 중', '추진 중', '완료', '보류'];

/// 전체 공개: 모든 학생, 학생회: 학생회 임원만
const activityScopes = ['전체 공개', '학생회'];

/// 추진 이력의 유형
const historyKinds = ['질의', '회의', '협의', '추진', '보고'];

class ActivityHistory {
  ActivityHistory.fromJson(Json json)
    : id = json['id'] as int,
      kind = json['kind'] as String,
      at = json['at'] == null ? null : parseDate(json['at'] as String),
      title = json['title'] as String,
      body = json['body'] as String?,
      link = switch (json['link']) {
        {'label': final String label, 'url': final String url} => (
          label: label,
          url: url,
        ),
        _ => null,
      };

  final int id;
  final String kind;

  /// 예정된 이력이면 없다.
  final DateTime? at;
  final String title;
  final String? body;
  final ({String label, String url})? link;
}

/// 활동 계획서
class ActivityPlan {
  ActivityPlan.fromJson(Json json)
    : author = json['author'] as String,
      writtenAt = parseDate(json['writtenAt'] as String),
      period = json['period'] as String,
      steps = [
        for (final step in json['steps'] as List)
          (
            title: (step as Json)['title'] as String,
            body: step['body'] as String,
          ),
      ],
      cooperation = json['cooperation'] as String,
      staff = [
        for (final person in json['staff'] as List)
          (
            role: (person as Json)['role'] as String,
            name: person['name'] as String,
          ),
      ],
      cost = json['cost'] as String,
      concerns = json['concerns'] as String;

  final String author;
  final DateTime writtenAt;
  final String period;
  final List<({String title, String body})> steps;
  final String cooperation;
  final List<({String role, String name})> staff;
  final String cost;
  final String concerns;
}

class Activity {
  Activity.fromJson(Json json)
    : id = json['id'] as int,
      title = json['title'] as String,
      description = json['description'] as String,
      status = json['status'] as String,
      scope = json['scope'] as String,
      department = (json['department'] as Json?)?['name'] as String?,
      owner = (json['owner'] as Json?)?['name'] as String?,
      registeredAt = parseDate(json['registeredAt'] as String),
      inquiryIds = (json['inquiryIds'] as List).cast<int>(),
      surveyIds = (json['surveyIds'] as List).cast<int>(),
      history = [
        for (final item in json['history'] as List? ?? const [])
          ActivityHistory.fromJson(item as Json),
      ],
      plan = json['plan'] == null
          ? null
          : ActivityPlan.fromJson(json['plan'] as Json),
      visibleInquiryIds = [
        for (final item in json['inquiries'] as List? ?? const [])
          (item as Json)['id'] as int,
      ],
      visibleSurveyIds = [
        for (final item in json['surveys'] as List? ?? const [])
          (item as Json)['id'] as int,
      ],
      canChangeScope = json['canChangeScope'] as bool? ?? false;

  final int id;
  final String title;
  final String description;
  final String status;
  final String scope;
  final String? department;
  final String? owner;
  final DateTime registeredAt;
  final List<int> inquiryIds;
  final List<int> surveyIds;

  /* 상세에서만 온다 */

  /// 오래된 이력이 앞, 예정된 이력은 맨 뒤
  final List<ActivityHistory> history;
  final ActivityPlan? plan;

  /// 볼 수 있는 연결 질의와 설문
  final List<int> visibleInquiryIds;
  final List<int> visibleSurveyIds;

  /// 담당자(없으면 학생회 누구나)만 공개 범위를 바꾼다.
  final bool canChangeScope;

  /// 학생 화면 목록에서 부서 뒤에 붙는 연계 정보
  String? get note => inquiryIds.isNotEmpty
      ? '질의 #${inquiryIds.first}에서 시작'
      : surveyIds.isNotEmpty
      ? '설문 연계'
      : null;
}

/// [publicOnly]: 학생 화면. 학생회 임원이 학생 화면을 볼 때도 전체 공개만 보인다.
Future<List<Activity>> listActivities({
  bool publicOnly = false,
  bool hideOnHold = false,
}) async => (await api.listAll('/activities', {
  if (publicOnly) 'scope': '전체 공개',
  if (hideOnHold) 'hideOnHold': true,
})).map(Activity.fromJson).toList();

/// 랜딩 (로그인 전): 보류를 뺀 전체 공개 활동
Future<List<Activity>> listLandingActivities() async {
  final page = await api.get(
    '/activities/landing',
    query: {'pageSize': 100},
    auth: false,
  ) as Json;
  return [
    for (final row in page['items'] as List) Activity.fromJson(row as Json),
  ];
}

Future<Activity> getActivity(int id, {bool publicOnly = false}) async {
  final activity = Activity.fromJson(
    await orNotFound(api.get('/activities/$id'), '활동을 찾을 수 없습니다.') as Json,
  );
  if (publicOnly && activity.scope != '전체 공개') {
    throw const NotFoundException('활동을 찾을 수 없습니다.');
  }
  return activity;
}

/// 활동 등록 내용. 임시 저장은 웹과 같은 모양이라 서로 이어 쓸 수 있다.
class ActivityInput {
  const ActivityInput({
    this.title = '',
    this.description = '',
    this.inquiryIds = const [],
    this.firstRecord = '',
    this.department,
    this.ownerId = '',
    this.scope = '전체 공개',
  });

  factory ActivityInput.fromJson(Json json) {
    String text(String key) => switch (json[key]) {
      final String value => value,
      _ => '',
    };
    return ActivityInput(
      title: text('title'),
      description: text('description'),
      inquiryIds: [
        for (final id in json['inquiryIds'] as List? ?? const [])
          ?int.tryParse('$id'),
      ],
      firstRecord: text('firstRecord'),
      department: text('department'),
      ownerId: text('ownerId'),
      scope: text('scope') == '학생회' ? '학생회' : '전체 공개',
    );
  }

  final String title;
  final String description;
  final List<int> inquiryIds;
  final String firstRecord;

  /// 부서 이름. null이면 아직 고르지 않음, 빈 문자열이면 부서 없음
  final String? department;
  final String ownerId;
  final String scope;

  Json toJson() => {
    'title': title,
    'description': description,
    'inquiryIds': [for (final id in inquiryIds) '$id'],
    'firstRecord': firstRecord,
    'department': department ?? '',
    'ownerId': ownerId,
    'scope': scope,
  };
}

Future<int> createActivity(
  ActivityInput input,
  List<DepartmentRef> departments,
) async {
  final created = await api.post('/activities', {
    'title': input.title.trim(),
    'description': input.description.trim(),
    'scope': input.scope,
    'status': '검토 중',
    'departmentId': departments
        .where((item) => item.name == input.department)
        .firstOrNull
        ?.id,
    if (input.ownerId.isNotEmpty) 'ownerId': input.ownerId,
    if (input.firstRecord.trim().isNotEmpty)
      'firstRecord': input.firstRecord.trim(),
    // 서버가 질의를 연결하고 추진 이력에 질의 기록을 남긴다.
    'inquiryIds': input.inquiryIds,
  }) as Json;
  return created['id'] as int;
}

/// 임시 저장한 활동 등록 내용 (등록하면 서버가 지운다)
Future<ActivityInput?> getActivityDraft() async {
  final draft = await api.get('/activities/draft') as Json?;
  final data = draft?['data'];
  return data == null ? null : ActivityInput.fromJson(data as Json);
}

Future<void> saveActivityDraft(ActivityInput input) =>
    api.request('PUT', '/activities/draft', body: input.toJson());

/// 이력 추가. 날짜 순서는 서버가 맞춘다.
Future<void> addHistory(
  int id, {
  required String kind,
  required DateTime date,
  required String title,
  required String body,
}) => api.post('/activities/$id/history', {
  'kind': kind,
  'title': title.trim(),
  if (body.trim().isNotEmpty) 'body': body.trim(),
  'at': DateTime(date.year, date.month, date.day, 12).toUtc().toIso8601String(),
});

Future<void> deleteHistory(int id, int historyId) =>
    api.request('DELETE', '/activities/$id/history/$historyId');

Future<void> setActivityScope(int id, String scope) =>
    api.request('PATCH', '/activities/$id/scope', body: {'scope': scope});

/// 질의를 이 활동에 연결한다. 서버가 추진 이력에 질의 기록을 남긴다.
Future<void> linkInquiry(int id, int inquiryId) => api.request(
  'PUT',
  '/inquiries/$inquiryId/activity',
  body: {'activityId': id},
);
