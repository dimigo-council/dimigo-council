import 'dart:math';

import '../../core/api_client.dart';
import '../../core/api_error.dart';
import '../../core/format.dart';
import '../../core/services.dart';

/// 설문 API (백엔드 /surveys). 학생에게는 게시된 설문만 온다.
/// 응답은 한 번만 낼 수 있고 고칠 수 없다. 서버는 누가 어떤 답을 냈는지 저장하지 않아
/// 내 답은 돌려받지 못한다. 제출 전 이어 쓰기는 앱이 켜져 있는 동안만 기억한다.

enum QuestionType {
  single('단일 선택'),
  multiple('복수 선택'),
  short('단답형'),
  long('장문형');

  const QuestionType(this.label);

  final String label;

  bool get hasChoices => this == single || this == multiple;
}

class Question {
  const Question({
    required this.id,
    required this.type,
    this.title = '',
    this.required = false,
    this.options = const [],
    this.maxSelections,
    this.maxLength = 500,
    this.placeholder,
  });

  Question.fromJson(Json json)
    : this(
        id: json['id'] as String,
        type: QuestionType.values.byName(json['type'] as String),
        title: json['title'] as String,
        required: json['required'] as bool,
        options: (json['options'] as List? ?? const []).cast<String>(),
        maxSelections: json['maxSelections'] as int?,
        maxLength: json['maxLength'] as int? ?? 500,
        placeholder: json['placeholder'] as String?,
      );

  final String id;
  final QuestionType type;
  final String title;
  final bool required;

  /// 단일·복수 선택
  final List<String> options;

  /// 복수 선택
  final int? maxSelections;

  /// 단답형·장문형
  final int maxLength;
  final String? placeholder;

  Json toJson() => {
    'id': id,
    'type': type.name,
    'title': title,
    'required': required,
    if (type.hasChoices) 'options': options,
    if (type == QuestionType.multiple) 'maxSelections': ?maxSelections,
    if (!type.hasChoices) ...{
      'maxLength': maxLength,
      'placeholder': ?placeholder,
    },
  };
}

/// 문항 id → String(하나) 또는 `List<String>`(복수 선택)
typedef Answers = Map<String, Object>;

bool isAnswered(Object? value) => switch (value) {
  final String text => text.trim().isNotEmpty,
  final List<String> list => list.isNotEmpty,
  _ => false,
};

class Survey {
  Survey.fromJson(Json json)
    : id = json['id'] as int,
      title = json['title'] as String,
      intro = json['intro'] as String,
      department = (json['department'] as Json?)?['name'] as String?,
      audience = json['audience'] as String,
      collectsClass = json['collectsClass'] as bool,
      activity = switch (json['activity']) {
        {'id': final int id, 'title': final String title} => (
          id: id,
          title: title,
        ),
        _ => null,
      },
      opensAt = _date(json['opensAt']),
      closesAt = _date(json['closesAt']),
      deadline = _date(json['deadline'] ?? json['closesAt']),
      stage = json['stage'] as String,
      isClosed = json['isClosed'] as bool,
      questionCount = json['questionCount'] as int,
      responses = json['responses'] as int,
      target = json['target'] as int,
      submitted = json['myStatus'] == 'submitted',
      canRespond = json['canRespond'] as bool,
      questions = [
        for (final item in json['questions'] as List? ?? const [])
          Question.fromJson(item as Json),
      ];

  static DateTime? _date(Object? iso) =>
      iso == null ? null : parseDate(iso as String);

  final int id;
  final String title;
  final String intro;
  final String? department;
  final String audience;

  /// 학년·반을 함께 받는지. 이름은 어떤 설문도 수집하지 않는다.
  final bool collectsClass;

  /// 연결 활동. 학생에게는 학생회 공개 범위의 활동이면 비어 있다.
  final ({int id, String title})? activity;
  final DateTime? opensAt;

  /// 응답을 받는 마지막 시각. "응답 받기"를 일찍 끄면 그 시각이다.
  final DateTime? closesAt;

  /// 처음 정한 마감일
  final DateTime? deadline;

  /// draft(작성 중) → scheduled(예약) → published(공개)
  final String stage;
  final bool isClosed;
  final int questionCount;
  final int responses;
  final int target;
  final bool submitted;

  /// 지금 응답할 수 있는지 (진행 중, 아직 응답하지 않았고, 응답 대상 학년·반)
  final bool canRespond;

  /// 상세에서만 온다.
  final List<Question> questions;

  /// 제출하기 전까지 이어 쓰는 답이 있는지
  bool get hasDraft => _drafts.containsKey(id);

  /// 참여율 0~1
  double get participation => target > 0 ? min(1, responses / target) : 0;

  String get closesText => closesAt == null ? '마감일 없음' : shortDate(closesAt!);

  /// 마감까지 남은 날: D-3, 오늘 마감, 마감
  String dday([DateTime? now]) {
    if (isClosed) return '마감';
    if (closesAt == null) return '진행 중';
    final days = dayDiff(now ?? DateTime.now(), closesAt!);
    return days <= 0 ? '오늘 마감' : 'D-$days';
  }
}

/// 시안 기준 6문항 약 2분, 10문항 약 4분
int estimatedMinutes(int questionCount) =>
    max(1, (questionCount * 0.4).round());

/// 응답자 정보 안내
String respondentNotice(bool collectsClass) => collectsClass
    ? '이름은 수집하지 않고 학년과 반만 함께 받아요. 회원가입 때 학년·반을 입력한 학생만 응답할 수 있어요.'
    : '이름과 학년·반을 수집하지 않아요. 중복 참여를 막기 위해 참여 여부만 기록해요.';

/// 제출하기 전까지 이어 쓰는 답과 처음 연 시각 (로그아웃하면 비운다)
final _drafts = <int, Answers>{};
final _openedAt = <int, DateTime>{};

void forgetSurveyDrafts() {
  _drafts.clear();
  _openedAt.clear();
}

Answers surveyDraft(int id) => {...?_drafts[id]};

void saveAnswers(int id, Answers answers) => _drafts[id] = {...answers};

/// 게시된 설문 (진행 중, 마감). 학생회에게 오는 작성 중·예약 설문은 뺀다.
Future<List<Survey>> listSurveys() async =>
    (await api.listAll('/surveys'))
        .map(Survey.fromJson)
        .where((survey) => survey.stage == 'published')
        .toList();

/// 진행 중인 설문을 마감 임박순으로
List<Survey> openByDeadline(List<Survey> surveys) =>
    surveys.where((survey) => !survey.isClosed).toList()..sort(compareDeadline);

int compareDeadline(Survey a, Survey b) =>
    (a.closesAt ?? DateTime(9999)).compareTo(b.closesAt ?? DateTime(9999));

/// 서버의 설문 그대로 (설문 만들기에서는 작성 중 설문도 연다)
Future<Survey> getSurvey(int id) async => Survey.fromJson(
  await orNotFound(api.get('/surveys/$id'), '설문을 찾을 수 없습니다.') as Json,
);

/// 응답 화면: 게시한 설문만 연다.
Future<Survey> openSurvey(int id) async {
  final survey = await getSurvey(id);
  if (survey.stage != 'published') {
    throw const NotFoundException('아직 게시하지 않은 설문입니다.');
  }
  _openedAt.putIfAbsent(id, DateTime.now);
  return survey;
}

Future<void> submitResponse(int id, Answers answers) async {
  final opened = _openedAt[id];
  await api.post('/surveys/$id/responses', {
    'answers': answers,
    if (opened != null)
      'durationSeconds': min(
        86400,
        DateTime.now().difference(opened).inSeconds,
      ),
  });
  _drafts.remove(id);
  _openedAt.remove(id);
}

/* ---------- 설문 만들기와 결과 (학생회) ---------- */

/// 설문 만들기: 빈 작성 중 설문을 만든다. 부서는 서버가 만든 사람의 부서로 정한다.
Future<int> createSurveyDraft() async {
  final created = await api.post('/surveys', {
    'title': '',
    'intro': '',
    'grades': [1, 2, 3],
    'collectsClass': false,
    'questions': [
      const Question(
        id: 'q1',
        type: QuestionType.single,
        required: true,
        options: ['', ''],
      ).toJson(),
    ],
  }) as Json;
  return created['id'] as int;
}

/// 응답 대상 글자("전교생", "1학년, 2학년") → 학년
List<int> gradesOf(String audience) {
  final picked = [
    for (final grade in const [1, 2, 3])
      if (audience.contains('$grade학년')) grade,
  ];
  return picked.isEmpty ? const [1, 2, 3] : picked;
}

/// 편집 화면에서 고치는 부분
class SurveyDraft {
  const SurveyDraft({
    required this.title,
    required this.intro,
    required this.collectsClass,
    required this.grades,
    required this.activityId,
    required this.opensOn,
    required this.closesOn,
    required this.questions,
  });

  final String title;
  final String intro;
  final bool collectsClass;
  final List<int> grades;
  final int? activityId;

  /// 공개는 그날 9시, 마감은 그날 23:59
  final DateTime? opensOn;
  final DateTime? closesOn;
  final List<Question> questions;

  DateTime? get opensAt => opensOn == null
      ? null
      : DateTime(opensOn!.year, opensOn!.month, opensOn!.day, 9);

  DateTime? get closesAt => closesOn == null
      ? null
      : DateTime(closesOn!.year, closesOn!.month, closesOn!.day, 23, 59);

  Json toJson() => {
    'title': title.trim(),
    'intro': intro.trim(),
    'activityId': activityId,
    'grades': collectsClass ? grades : const [1, 2, 3],
    'collectsClass': collectsClass,
    'opensAt': opensAt?.toUtc().toIso8601String(),
    'closesAt': closesAt?.toUtc().toIso8601String(),
    'questions': [for (final question in questions) question.toJson()],
  };
}

Future<void> saveSurveyDraft(int id, SurveyDraft draft) =>
    api.request('PATCH', '/surveys/$id', body: draft.toJson());

/// 게시. 시작일이 오늘 이후면 그날 공개되도록 예약되고, 아니면 바로 공개된다.
Future<void> publishSurvey(int id) => api.post('/surveys/$id/publish');

class QuestionResult {
  QuestionResult.fromJson(Json json)
    : id = json['id'] as String,
      title = json['title'] as String,
      type = QuestionType.values.byName(json['type'] as String),
      answered = json['answered'] as int,
      rows = [
        for (final row in json['rows'] as List? ?? const [])
          (
            label: (row as Json)['label'] as String,
            count: row['count'] as int,
            ratio: (row['ratio'] as num).toDouble(),
          ),
      ],
      answers = (json['answers'] as List? ?? const []).cast<String>();

  final String id;
  final String title;
  final QuestionType type;
  final int answered;

  /// ratio는 이 문항에 답한 사람 대비라 복수 선택은 합이 1을 넘을 수 있다.
  final List<({String label, int count, double ratio})> rows;
  final List<String> answers;
}

class SurveyResults {
  SurveyResults.fromJson(Json json)
    : survey = Survey.fromJson(json['survey'] as Json),
      respondents = json['respondents'] as int,
      target = json['target'] as int,
      participation = (json['participationRate'] as num).toDouble(),
      questions = [
        for (final item in json['questions'] as List)
          QuestionResult.fromJson(item as Json),
      ];

  final Survey survey;
  final int respondents;
  final int target;
  final double participation;
  final List<QuestionResult> questions;
}

/// 설문 결과: 서버가 분석한 문항별 결과
Future<SurveyResults> getSurveyResults(int id) async => SurveyResults.fromJson(
  await orNotFound(api.get('/surveys/$id/results'), '설문을 찾을 수 없습니다.') as Json,
);
