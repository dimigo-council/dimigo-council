import '../core/api_client.dart';
import '../core/format.dart';

/// 데모 계정에 들어가는 인증 코드
const demoCode = '000000';
const demoStudentsPerGrade = 40;

String iso(DateTime date) => date.toUtc().toIso8601String();

/// 오늘부터 [days]일 뒤 (음수면 전)
DateTime _at(int days, [int hour = 10]) {
  final now = DateTime.now();
  return DateTime(now.year, now.month, now.day + days, hour);
}

String day(int days) => isoDay(_at(days));

/// 데모에 보이는 예시 데이터. 이름과 내용은 모두 지어냈다.
class DemoData {
  int _historyId = 0;
  int nextHistoryId() => ++_historyId;

  int nextId(List<Json> rows) =>
      rows.fold(0, (max, it) => it['id'] as int > max ? it['id'] as int : max) +
      1;

  final activityDrafts = <String, Json>{};

  final departments = <Json>[
    {'id': 1, 'name': 'IT부'},
    {'id': 2, 'name': '생활체육부'},
    {'id': 3, 'name': '문화예술부'},
    {'id': 4, 'name': '학생생활부'},
  ];

  Json newUser(String id, String email) => {
    'id': id,
    'email': email,
    'permissions': 0,
    'name': null,
    'grade': null,
    'class': null,
    'onboardingCompletedAt': null,
    'departmentId': null,
    'role': null,
    'position': null,
  };

  Json _user(
    String id,
    String account,
    String name,
    int grade,
    int klass, {
    int permissions = 0,
    int? departmentId,
    String? role,
    String? position,
  }) => {
    ...newUser(id, '$account@dimigo.hs.kr'),
    'name': name,
    'grade': grade,
    'class': klass,
    'permissions': permissions,
    'onboardingCompletedAt': iso(_at(-90)),
    'departmentId': departmentId,
    'role': role,
    'position': position,
  };

  late final users = <Json>[
    _user('student', 'student', '김디미', 2, 3),
    _user(
      'council',
      'council',
      '이하늘',
      2,
      5,
      permissions: 4,
      departmentId: 1,
      role: 'head',
    ),
    _user('admin', 'admin', '박도윤', 3, 1, permissions: 5, position: '회장'),
    _user(
      'sports',
      'sports',
      '최서연',
      2,
      1,
      permissions: 4,
      departmentId: 2,
      role: 'head',
    ),
    _user(
      'culture',
      'culture',
      '정민준',
      1,
      4,
      permissions: 4,
      departmentId: 3,
      role: 'member',
    ),
    _user(
      'dev',
      'dev',
      '한지우',
      1,
      2,
      permissions: 4,
      departmentId: 1,
      role: 'member',
    ),
    _user('student2', 'student2', '오세아', 1, 6),
    _user('student3', 'student3', '윤가람', 3, 2),
  ];

  Json _history(
    String kind,
    int? days,
    String title, {
    String? body,
    (String, String)? link,
  }) => {
    'id': nextHistoryId(),
    'kind': kind,
    'at': days == null ? null : iso(_at(days)),
    'title': title,
    'body': body,
    'link': link == null ? null : {'label': link.$1, 'url': link.$2},
  };

  Json _activity(
    int id,
    String title,
    String status, {
    required String description,
    required int days,
    int? departmentId,
    String? owner,
    String scope = '전체 공개',
    List<Json>? history,
    Json? plan,
  }) => {
    'id': id,
    'title': title,
    'description': description,
    'status': status,
    'scope': scope,
    'departmentId': departmentId,
    'ownerId': owner,
    'registeredAt': iso(_at(days)),
    'history': history ?? [_history('추진', days, '활동 등록')],
    'plan': plan,
  };

  late final activities = <Json>[
    _activity(
      24,
      '교내 와이파이 속도 개선',
      '추진 중',
      description: '저녁 시간에 느려지는 학습실과 기숙사 와이파이를 점검하고 공유기를 늘려요.',
      days: -20,
      departmentId: 1,
      owner: 'council',
      history: [
        _history(
          '질의',
          -24,
          '질의 #128 접수',
          body: '저녁 자습 시간에 와이파이가 자주 끊긴다는 질의가 접수됐어요.',
          link: ('질의 보기', '/inquiries?id=128'),
        ),
        _history('회의', -18, '정기 회의에서 활동으로 채택'),
        _history('협의', -9, '전산실과 공유기 증설 협의', body: '학습실 두 곳부터 먼저 바꾸기로 했어요.'),
        _history('추진', -2, '사용 실태 설문 시작', link: ('설문 보기', '/surveys/11')),
        _history('보고', null, '결과 보고와 증설 완료'),
      ],
      plan: {
        'author': '이하늘',
        'writtenAt': iso(_at(-17)),
        'period': '${shortDate(_at(-20))} – ${shortDate(_at(25))}',
        'steps': [
          {'title': '실태 조사', 'body': '시간대와 장소별로 속도를 재고 설문을 받아요.'},
          {'title': '공유기 증설', 'body': '가장 느린 두 곳부터 바꿔요.'},
        ],
        'cooperation': '전산실, 학생생활부',
        'staff': [
          {'role': '총괄', 'name': '이하늘'},
          {'role': '조사', 'name': '한지우'},
        ],
        'cost': '공유기 4대, 약 60만 원',
        'concerns': '공사하는 동안 일부 구역에서 인터넷이 끊길 수 있어요.',
      },
    ),
    _activity(
      23,
      '체육관 점심시간 개방',
      '검토 중',
      description: '점심시간에 체육관을 열어 누구나 쓸 수 있게 하는 방안을 검토해요.',
      days: -12,
      departmentId: 2,
      owner: 'sports',
    ),
    _activity(
      22,
      '학생회실 비품 정리',
      '추진 중',
      description: '학생회실 비품 목록을 만들고 필요한 물품을 신청해요.',
      days: -10,
      departmentId: 4,
      scope: '학생회',
    ),
    _activity(
      21,
      '가을 축제 부스 운영',
      '완료',
      description: '동아리 부스 신청을 받고 배치와 안내를 맡았어요.',
      days: -60,
      departmentId: 3,
      owner: 'culture',
    ),
    _activity(
      20,
      '매점 메뉴 확대',
      '보류',
      description: '매점 운영 업체 계약이 끝난 뒤 다시 검토해요.',
      days: -75,
      departmentId: 4,
    ),
  ];

  Json newInquiry({
    required int id,
    required String title,
    required String body,
    required String author,
    required DateTime at,
  }) => {
    'id': id,
    'title': title,
    'body': body,
    'scope': '전체 공개',
    'anonymous': false,
    'authorId': author,
    'status': '접수',
    'departmentId': null,
    'answer': null,
    'rejectReason': null,
    'statusDates': <String, dynamic>{'접수': iso(at)},
    'submittedAt': iso(at),
    'likedBy': <String>{},
    'activityId': null,
  };

  static Set<String> _likes(int count) => {
    for (var i = 0; i < count; i++) 'someone-$i',
  };

  late final inquiries = <Json>[
    {
      ...newInquiry(
        id: 131,
        title: '도서관 주말 개방 시간을 늘려 주세요',
        body: '시험 기간만이라도 주말에 밤 10시까지 열면 좋겠어요.',
        author: 'student',
        at: _at(-1),
      ),
      'likedBy': _likes(12),
    },
    {
      ...newInquiry(
        id: 130,
        title: '세탁실 건조기가 고장 났어요',
        body: '3층 세탁실 건조기 두 대가 지난주부터 작동하지 않아요.',
        author: 'student2',
        at: _at(-3),
      ),
      'anonymous': true,
      'likedBy': _likes(27),
    },
    {
      ...newInquiry(
        id: 129,
        title: '동아리 예산 신청 일정이 궁금합니다',
        body: '이번 학기 동아리 예산은 언제까지 신청할 수 있나요?',
        author: 'student',
        at: _at(-8),
      ),
      'scope': '학생회만',
      'status': '답변 완료',
      'departmentId': 3,
      'answer': {
        'body': '이번 달 말까지 신청서를 받아요. 양식은 동아리 부장에게 전달했어요.',
        'at': iso(_at(-6)),
        'departmentId': 3,
      },
      'statusDates': <String, dynamic>{
        '접수': iso(_at(-8)),
        '답변 완료': iso(_at(-6)),
      },
    },
    {
      ...newInquiry(
        id: 128,
        title: '저녁 자습 시간에 와이파이가 자주 끊겨요',
        body: '학습실에서 인터넷 강의를 듣는데 밤 8시쯤이면 자주 끊깁니다. 점검해 주실 수 있나요?',
        author: 'student3',
        at: _at(-24),
      ),
      'status': '처리 완료',
      'departmentId': 1,
      'answer': {
        'body': '활동으로 등록해 전산실과 함께 개선하고 있어요.',
        'at': iso(_at(-20)),
        'departmentId': 1,
      },
      'statusDates': <String, dynamic>{
        '접수': iso(_at(-24)),
        '답변 완료': iso(_at(-20)),
        '처리 완료': iso(_at(-18)),
      },
      'likedBy': _likes(48),
      'activityId': 24,
    },
    {
      ...newInquiry(
        id: 127,
        title: '기숙사 소등 시간을 없애 주세요',
        body: '늦게까지 공부하고 싶습니다.',
        author: 'student',
        at: _at(-30),
      ),
      'status': '반려',
      'departmentId': 4,
      'rejectReason': '생활관 규정으로 정해져 있어 학생회가 바꿀 수 없어요. 대신 학습실 연장을 제안해 볼게요.',
      'statusDates': <String, dynamic>{
        '접수': iso(_at(-30)),
        '반려': iso(_at(-28)),
      },
    },
  ];

  static const _wifi = [
    {
      'id': 'q1',
      'type': 'single',
      'title': '와이파이가 가장 느린 시간은 언제인가요?',
      'required': true,
      'options': ['아침', '점심', '저녁', '밤'],
    },
    {
      'id': 'q2',
      'type': 'multiple',
      'title': '주로 어디에서 쓰나요?',
      'required': true,
      'options': ['교실', '학습실', '기숙사', '도서관'],
      'maxSelections': 2,
    },
    {
      'id': 'q3',
      'type': 'short',
      'title': '특히 느린 장소를 알려 주세요',
      'required': false,
      'maxLength': 100,
    },
    {
      'id': 'q4',
      'type': 'long',
      'title': '바라는 점을 자유롭게 적어 주세요',
      'required': false,
      'maxLength': 1000,
    },
  ];

  Json _survey(
    int id,
    String title,
    String intro, {
    required int opens,
    required int closes,
    required int activityId,
    int? departmentId,
    bool collectsClass = false,
    List<Json> answers = const [],
    List<Json> questions = _wifi,
  }) => {
    'id': id,
    'title': title,
    'intro': intro,
    'stage': 'published',
    'activityId': activityId,
    'departmentId': departmentId,
    'grades': [1, 2, 3],
    'collectsClass': collectsClass,
    'opensAt': iso(_at(opens, 0)),
    'closesAt': iso(_at(closes, 23)),
    'questions': questions,
    'respondents': <String>{},
    'answers': answers,
  };

  late final surveys = <Json>[
    _survey(
      11,
      '교내 와이파이 사용 실태 조사',
      '어디를 먼저 고칠지 정하려고 해요. 2분이면 끝나요.',
      opens: -2,
      closes: 3,
      activityId: 24,
      departmentId: 1,
      answers: [
        for (var i = 0; i < 54; i++)
          {
            'q1': ['저녁', '밤', '저녁', '점심'][i % 4],
            'q2': i.isEven ? ['학습실', '기숙사'] : ['교실'],
            if (i % 6 == 0) 'q3': '${i ~/ 6 + 1}층 학습실',
            if (i % 9 == 0) 'q4': '영상 강의가 끊기지 않으면 좋겠어요.',
          },
      ],
    ),
    _survey(
      10,
      '점심시간 체육관 개방 수요 조사',
      '체육관을 연다면 얼마나 쓸지 알려 주세요.',
      opens: -5,
      closes: 9,
      activityId: 23,
      departmentId: 2,
      collectsClass: true,
      answers: [
        for (var i = 0; i < 18; i++) {'q1': i % 3 == 0 ? '주 1회' : '주 3회 이상'},
      ],
      questions: const [
        {
          'id': 'q1',
          'type': 'single',
          'title': '점심시간에 체육관을 얼마나 쓸 것 같나요?',
          'required': true,
          'options': ['주 3회 이상', '주 1회', '거의 쓰지 않음'],
        },
      ],
    ),
    _survey(
      9,
      '가을 축제 만족도 조사',
      '내년 축제를 더 잘 준비하려고 해요.',
      opens: -50,
      closes: -40,
      activityId: 21,
      departmentId: 3,
      answers: [
        for (var i = 0; i < 91; i++) {'q1': i % 5 == 0 ? '보통이에요' : '만족해요'},
      ],
      questions: const [
        {
          'id': 'q1',
          'type': 'single',
          'title': '축제는 어땠나요?',
          'required': true,
          'options': ['만족해요', '보통이에요', '아쉬워요'],
        },
      ],
    ),
  ];

  Json _task(
    int id,
    String title,
    String status, {
    required int due,
    required String assignee,
    int? activityId,
    int? departmentId,
    String? tag,
  }) => {
    'id': id,
    'title': title,
    'status': status,
    'tag': tag,
    'activityId': activityId,
    'departmentId': departmentId,
    'assigneeId': assignee,
    'assignerId': 'admin',
    'startAt': day(due - 7),
    'dueAt': day(due),
    'logs': <Json>[
      {
        'at': iso(_at(due - 7)),
        'kind': '배정',
        'text': '업무를 배정했어요.',
        'status': '예정됨',
      },
      if (status != '예정됨')
        {
          'at': iso(_at(due - 5)),
          'kind': '상태',
          'text': '$status(으)로 바꿨어요.',
          'status': status,
        },
    ],
  };

  late final tasks = <Json>[
    _task(
      45,
      '와이파이 설문 결과 정리',
      '진행 중',
      due: 0,
      assignee: 'council',
      activityId: 24,
      departmentId: 1,
    ),
    _task(
      44,
      '공유기 견적서 받기',
      '검토 요청',
      due: 2,
      assignee: 'council',
      activityId: 24,
      departmentId: 1,
    ),
    _task(
      43,
      '정기 회의 안건 모으기',
      '예정됨',
      due: 5,
      assignee: 'council',
      departmentId: 1,
      tag: '회의',
    ),
    _task(
      42,
      '학습실 속도 측정',
      '완료',
      due: -3,
      assignee: 'council',
      activityId: 24,
      departmentId: 1,
    ),
    _task(
      41,
      '체육관 안전 수칙 확인',
      '진행 중',
      due: 4,
      assignee: 'sports',
      activityId: 23,
      departmentId: 2,
    ),
  ];
}
