import '../../core/api_client.dart';
import '../../core/api_error.dart';
import '../../core/format.dart';
import '../../core/services.dart';

/// 질의(질문과 건의) API (백엔드 /inquiries).
/// 익명 작성자 가리기, 답변 노출 범위, 공개 범위 거르기는 서버가 한다.

const inquiryStatuses = ['접수', '답변 완료', '처리 완료', '반려'];

class Inquiry {
  Inquiry._(Json json, this.department, this.statusDates, this.answer)
    : id = json['id'] as int,
      title = json['title'] as String,
      body = json['body'] as String,
      scope = json['scope'] as String,
      anonymous = json['anonymous'] as bool,
      author = json['author'] as String?,
      authorClass = json['authorClass'] as String?,
      status = json['status'] as String,
      submittedAt = parseDate(json['submittedAt'] as String),
      likes = json['likes'] as int,
      liked = json['liked'] as bool,
      mine = json['mine'] as bool,
      activity = switch (json['activity']) {
        {'id': final int id, 'title': final String title} => (
          id: id,
          title: title,
        ),
        _ => null,
      };

  factory Inquiry.fromJson(Json json) {
    final department = (json['department'] as Json?)?['name'] as String?;
    final dates = {
      for (final MapEntry(:key, :value)
          in (json['statusDates'] as Json).entries)
        if (value != null) key: parseDate(value as String),
    };
    final reply = json['answer'] as Json?;
    final reason = json['rejectReason'] as String?;
    // 답변 말풍선은 하나라, 반려되면 반려 사유를 그 자리에 보여준다.
    final answer = json['status'] == '반려' && reason != null && reason.isNotEmpty
        ? (
            department: department ?? '학생회',
            body: reason,
            at: dates['반려'] ?? parseDate(json['submittedAt'] as String),
          )
        : reply == null
        ? null
        : (
            department:
                (reply['department'] as Json?)?['name'] as String? ??
                department ??
                '학생회',
            body: reply['body'] as String,
            at: parseDate(reply['at'] as String),
          );
    return Inquiry._(json, department, dates, answer);
  }

  final int id;
  final String title;
  final String body;

  /// 전체 공개: 모든 학생, 학생회만: 학생회와 작성자만
  final String scope;
  final bool anonymous;

  /// 익명이면 null
  final String? author;
  final String? authorClass;
  final String status;
  final String? department;
  final ({String department, String body, DateTime at})? answer;
  final Map<String, DateTime> statusDates;
  final DateTime submittedAt;
  final int likes;
  final bool liked;
  final bool mine;
  final ({int id, String title})? activity;

  /// 목록 메타: #128 · 김호태 질의 · 생활스포츠부 답변
  String get meta => [
    '#$id',
    author == null ? '익명' : '$author 질의',
    if (answer != null || status != '접수')
      ?(department == null ? null : '$department 답변')
    else
      '담당자 배정 대기',
  ].join(' · ');

  /// 접수 → 답변 완료 → 처리 완료. 반려되면 마지막 단계가 반려가 된다.
  List<({String label, String date, bool done})> get steps => [
    for (final label in ['접수', '답변 완료', status == '반려' ? '반려' : '처리 완료'])
      (
        label: label,
        date: switch (statusDates[label]) {
          final date? => shortDate(date),
          null => '예정',
        },
        done: label == '접수' || statusDates[label] != null,
      ),
  ];
}

/// 학생: 전체 공개 질의와 내 질의, 학생회 임원: 모든 질의 (서버가 거른다)
Future<List<Inquiry>> listInquiries({bool mine = false}) async =>
    (await api.listAll('/inquiries', {
      if (mine) 'mine': true,
    })).map(Inquiry.fromJson).toList();

Future<Inquiry> getInquiry(int id) async => Inquiry.fromJson(
  await orNotFound(api.get('/inquiries/$id'), '질의를 찾을 수 없습니다.') as Json,
);

Future<int> createInquiry({
  required String title,
  required String body,
  required String scope,
  required bool anonymous,
}) async {
  final created = await api.post('/inquiries', {
    'title': title.trim(),
    'body': body.trim(),
    'scope': scope,
    // 익명은 전체 공개일 때만 고를 수 있다.
    'anonymous': scope == '전체 공개' && anonymous,
  }) as Json;
  return created['id'] as int;
}

/// 공감 켜기·끄기 (전체 공개 질의만)
Future<void> toggleLike(int id) => api.post('/inquiries/$id/like');

/// 학생회 처리. 답변 완료, 처리 완료(답변이 있어야 한다), 반려([body]가 사유, 필수).
/// 처리 완료와 반려는 되돌릴 수 없다.
Future<void> answerInquiry(
  int id, {
  required String status,
  required String body,
  required int? departmentId,
}) => api.post('/inquiries/$id/answer', {
  'status': status,
  if (body.trim().isNotEmpty) 'body': body.trim(),
  'departmentId': ?departmentId,
});
