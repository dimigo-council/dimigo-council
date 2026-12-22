import 'dart:convert';
import 'dart:typed_data';

import 'package:http/http.dart' as http;

import '../core/api_client.dart';
import '../core/session.dart';
import 'demo_data.dart';

class _Failure implements Exception {
  const _Failure(this.status, [this.message]);

  final int status;
  final String? message;
}

const _notFound = _Failure(404);
const _public = '전체 공개';

/// 서버 없이 앱을 둘러보고 테스트하는 백엔드. 데이터는 메모리에만 있어 앱을 끄면 처음으로 돌아간다.
/// 공개 범위, 답변 노출, 상태 바꾸기 규칙은 진짜 백엔드(apps/backend)를 따른다.
class DemoBackend extends http.BaseClient {
  DemoBackend() : _db = DemoData();

  final DemoData _db;

  /// 로그인한 사용자 (데모에는 한 번에 한 명뿐이다)
  Json? _signedIn;

  /// 켜면 모든 요청이 실패한다 (오프라인 테스트).
  bool offline = false;

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    final body = await request.finalize().toBytes();
    if (offline) throw http.ClientException('offline', request.url);
    try {
      final result = _handle(
        request.method,
        request.url.pathSegments,
        request.url.queryParameters,
        body.isEmpty ? const {} : jsonDecode(utf8.decode(body)) as Json,
        request.headers,
      );
      return _respond(request, result == null ? 204 : 200, result);
    } on _Failure catch (failure) {
      return _respond(request, failure.status, {'message': ?failure.message});
    }
  }

  http.StreamedResponse _respond(
    http.BaseRequest request,
    int status,
    Object? body,
  ) {
    final bytes = body == null ? Uint8List(0) : utf8.encode(jsonEncode(body));
    return http.StreamedResponse(
      Stream.value(bytes),
      status,
      request: request,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        if (request.url.path.startsWith('/auth/'))
          'set-cookie':
              'refresh_token=${_signedIn == null ? '' : 'demo'}; Path=/auth/refresh',
      },
    );
  }

  Object? _handle(
    String method,
    List<String> path,
    Map<String, String> query,
    Json body,
    Map<String, String> headers,
  ) {
    if (path case ['auth', ...final rest]) return _auth(rest, body);
    if (path case ['activities', 'landing']) {
      return _page(
        _db.activities
            .where((it) => it['scope'] == _public && it['status'] != '보류')
            .map(_activityRow),
        query,
      );
    }
    final viewer = _signedIn;
    if (viewer == null || !headers.containsKey('Authorization')) {
      throw const _Failure(401);
    }
    final council = _isCouncil(viewer);
    final admin = (viewer['permissions'] as int) & Permission.admin != 0;
    void needCouncil() {
      if (!council) throw const _Failure(403);
    }

    void needAdmin() {
      if (!admin) throw const _Failure(403);
    }

    int id() => int.tryParse(path[1]) ?? (throw _notFound);

    switch ((method, path)) {
      case ('GET', ['home', 'student']):
        return {
          'name': viewer['name'],
          'openSurveyCount': _db.surveys
              .where((it) => _surveyView(it, viewer)['canRespond'] == true)
              .length,
          'answeredInquiryCount': _db.inquiries
              .where((it) => it['authorId'] == viewer['id'])
              .where((it) => it['status'] == '답변 완료')
              .length,
        };
      case ('GET', ['home', 'council']):
        needCouncil();
        return _councilHome(viewer);

      case ('GET', ['activities']):
        return _page(
          _db.activities
              .where((it) => council || it['scope'] == _public)
              .where(
                (it) => query['scope'] == null || it['scope'] == query['scope'],
              )
              .where(
                (it) => query['hideOnHold'] != 'true' || it['status'] != '보류',
              )
              .map(_activityRow),
          query,
        );
      case ('GET', ['activities', 'draft']):
        needCouncil();
        final draft = _db.activityDrafts[viewer['id']];
        return {'data': draft};
      case ('PUT', ['activities', 'draft']):
        needCouncil();
        _db.activityDrafts[viewer['id'] as String] = body;
        return {'data': body};
      case ('POST', ['activities']):
        needCouncil();
        return _createActivity(viewer, body);
      case ('GET', ['activities', _]):
        final activity = _find(_db.activities, id());
        if (!council && activity['scope'] != _public) throw _notFound;
        return _activityDetail(activity, viewer);
      case ('PATCH', ['activities', _, 'scope']):
        final activity = _find(_db.activities, id());
        if (!_canChangeScope(activity, viewer)) throw const _Failure(403);
        activity['scope'] = body['scope'];
        return _activityDetail(activity, viewer);
      case ('POST', ['activities', _, 'history']):
        needCouncil();
        final activity = _find(_db.activities, id());
        _addHistory(activity, body);
        return _activityDetail(activity, viewer);
      case ('DELETE', ['activities', _, 'history', final historyId]):
        needCouncil();
        final activity = _find(_db.activities, id());
        (activity['history'] as List<Json>).removeWhere(
          (it) => '${it['id']}' == historyId,
        );
        return null;

      case ('GET', ['inquiries']):
        return _page(
          _db.inquiries
              .where((it) => _canView(it, viewer))
              .where(
                (it) =>
                    query['mine'] != 'true' || it['authorId'] == viewer['id'],
              )
              .map((it) => _inquiryView(it, viewer)),
          query,
        );
      case ('POST', ['inquiries']):
        final inquiry = {
          ..._db.newInquiry(
            id: _db.nextId(_db.inquiries),
            title: body['title'] as String,
            body: body['body'] as String,
            author: viewer['id'] as String,
            at: DateTime.now(),
          ),
          'scope': body['scope'],
          'anonymous': body['anonymous'],
        };
        _db.inquiries.insert(0, inquiry);
        return _inquiryView(inquiry, viewer);
      case ('GET', ['inquiries', _]):
        return _inquiryView(_inquiry(id(), viewer), viewer);
      case ('POST', ['inquiries', _, 'like']):
        final inquiry = _inquiry(id(), viewer);
        if (inquiry['scope'] != _public) throw const _Failure(400);
        final liked = inquiry['likedBy'] as Set<String>;
        final me = viewer['id'] as String;
        if (!liked.remove(me)) liked.add(me);
        return {'liked': liked.contains(me), 'likes': liked.length};
      case ('POST', ['inquiries', _, 'answer']):
        needCouncil();
        return _answer(_find(_db.inquiries, id()), body, viewer);
      case ('PUT', ['inquiries', _, 'activity']):
        needCouncil();
        final inquiry = _find(_db.inquiries, id());
        _linkInquiry(_find(_db.activities, body['activityId'] as int), inquiry);
        return _inquiryView(inquiry, viewer);

      case ('GET', ['surveys']):
        return _page(
          _db.surveys
              .where((it) => council || _stage(it) == 'published')
              .map((it) => _surveyView(it, viewer)),
          query,
        );
      case ('POST', ['surveys']):
        needCouncil();
        final survey = {
          ...body,
          'id': _db.nextId(_db.surveys),
          'stage': 'draft',
          'departmentId': viewer['departmentId'],
          'respondents': <String>{},
          'answers': <Json>[],
        };
        _db.surveys.insert(0, survey);
        return _surveyDetail(survey, viewer);
      case ('GET', ['surveys', _]):
        final survey = _find(_db.surveys, id());
        if (!council && _stage(survey) != 'published') throw _notFound;
        return _surveyDetail(survey, viewer);
      case ('PATCH', ['surveys', _]):
        needCouncil();
        final survey = _find(_db.surveys, id());
        if (survey['stage'] != 'draft') throw const _Failure(409);
        survey.addAll(body);
        return _surveyDetail(survey, viewer);
      case ('POST', ['surveys', _, 'publish']):
        needCouncil();
        final survey = _find(_db.surveys, id());
        survey['stage'] = 'published';
        final activity = _find(_db.activities, survey['activityId'] as int);
        _addHistory(activity, {
          'kind': '추진',
          'title': '설문 게시: ${survey['title']}',
          'at': iso(DateTime.now()),
          'link': {'label': '설문 보기', 'url': '/surveys/${survey['id']}'},
        });
        return _surveyDetail(survey, viewer);
      case ('POST', ['surveys', _, 'responses']):
        final survey = _find(_db.surveys, id());
        if (_surveyView(survey, viewer)['canRespond'] != true) {
          throw const _Failure(409);
        }
        (survey['respondents'] as Set<String>).add(viewer['id'] as String);
        (survey['answers'] as List<Json>).add(body['answers'] as Json);
        return {'submitted': true};
      case ('GET', ['surveys', _, 'results']):
        needCouncil();
        return _results(_find(_db.surveys, id()), viewer);

      case (_, ['tasks', ...]):
        needCouncil();
        return _tasks(method, path, query, body, viewer);

      case ('GET', ['members']):
        needCouncil();
        return _page(_db.users.where(_isCouncil).map(_memberView), query);
      case ('GET', ['departments']):
        if (!council && !admin) throw const _Failure(403);
        return _db.departments;
      case ('GET', ['admin', 'users']):
        needAdmin();
        final search = query['search']?.toLowerCase() ?? '';
        return _page(
          _db.users
              .where((it) => it['onboardingCompletedAt'] != null)
              .where((it) => query['council'] != 'true' || _isCouncil(it))
              .where(
                (it) =>
                    '${it['name']}'.toLowerCase().contains(search) ||
                    '${it['email']}'.contains(search),
              )
              .map(_memberView),
          query,
        );
      case (_, ['members', final userId, final what]):
        needAdmin();
        return _changeMember(
          _db.users.firstWhere(
            (it) => it['id'] == userId,
            orElse: () => throw _notFound,
          ),
          what,
          method,
          body,
        );
      case ('POST', ['departments']):
        needAdmin();
        final name = _departmentName(body);
        final department = {'id': _db.nextId(_db.departments), 'name': name};
        _db.departments.add(department);
        return department;
      case ('PATCH', ['departments', _]):
        needAdmin();
        return _find(_db.departments, id())..['name'] = _departmentName(body);
      case ('DELETE', ['departments', _]):
        needAdmin();
        final departmentId = id();
        _db.departments.removeWhere((it) => it['id'] == departmentId);
        for (final row in [
          ..._db.users,
          ..._db.activities,
          ..._db.tasks,
          ..._db.surveys,
          ..._db.inquiries,
        ]) {
          if (row['departmentId'] == departmentId) row['departmentId'] = null;
        }
        return null;
    }
    throw _notFound;
  }

  /* ---------- 로그인 ---------- */

  Object? _auth(List<String> path, Json body) {
    switch (path) {
      case ['login' || 'signup', 'email']:
        return const <String, Object?>{};
      case ['login' || 'signup', 'email', 'callback']:
        if (body['code'] != demoCode) {
          throw const _Failure(401, '인증 코드가 올바르지 않습니다.');
        }
        final email = body['email'] as String;
        var user = _db.users.where((it) => it['email'] == email).firstOrNull;
        if (user == null) {
          user = _db.newUser('u-${_db.users.length + 1}', email);
          _db.users.add(user);
        }
        _signedIn = user;
        return _tokens(user);
      case ['signup', 'onboarding']:
        final user = _signedIn ?? (throw const _Failure(401));
        user.addAll({...body, 'onboardingCompletedAt': iso(DateTime.now())});
        return _tokens(user);
      case ['refresh']:
        return _tokens(_signedIn ?? (throw const _Failure(401)));
      case ['logout']:
        _signedIn = null;
        return const <String, Object?>{};
    }
    throw _notFound;
  }

  static Json _tokens(Json user) {
    String part(Object value) =>
        base64Url.encode(utf8.encode(jsonEncode(value))).replaceAll('=', '');
    return {
      'accessToken':
          '${part({'alg': 'none'})}.'
          '${part({'user': user})}.demo',
    };
  }

  /* ---------- 공통 ---------- */

  static bool _isCouncil(Json user) =>
      (user['permissions'] as int) & Permission.council != 0;

  static Json _find(List<Json> rows, int id) =>
      rows.firstWhere((it) => it['id'] == id, orElse: () => throw _notFound);

  static Json _page(Iterable<Json> rows, Map<String, String> query) {
    final page = int.parse(query['page'] ?? '1');
    final size = int.parse(query['pageSize'] ?? '20');
    final all = rows.toList();
    return {
      'items': all.skip((page - 1) * size).take(size).toList(),
      'total': all.length,
    };
  }

  Json? _department(Object? id) =>
      _db.departments.where((it) => it['id'] == id).firstOrNull;

  Json? _person(Object? id) {
    final user = _db.users.where((it) => it['id'] == id).firstOrNull;
    return user == null ? null : {'id': user['id'], 'name': user['name']};
  }

  Json? _activityRef(Object? id) {
    final activity = _db.activities.where((it) => it['id'] == id).firstOrNull;
    return activity == null
        ? null
        : {'id': activity['id'], 'title': activity['title']};
  }

  /* ---------- 활동 ---------- */

  Json _activityRow(Json row) => {
    ...row,
    'history': null,
    'plan': null,
    'department': _department(row['departmentId']),
    'owner': _person(row['ownerId']),
    'inquiryIds': [
      for (final it in _db.inquiries)
        if (it['activityId'] == row['id']) it['id'],
    ],
    'surveyIds': [
      for (final it in _db.surveys)
        if (it['activityId'] == row['id'] && _stage(it) == 'published')
          it['id'],
    ],
  };

  bool _canChangeScope(Json activity, Json viewer) =>
      _isCouncil(viewer) &&
      (activity['ownerId'] == null || activity['ownerId'] == viewer['id']);

  Json _activityDetail(Json row, Json viewer) => {
    ..._activityRow(row),
    'history': row['history'],
    'plan': row['plan'],
    'inquiries': [
      for (final it in _db.inquiries)
        if (it['activityId'] == row['id'] && _canView(it, viewer))
          {'id': it['id']},
    ],
    'surveys': [
      for (final it in _db.surveys)
        if (it['activityId'] == row['id'] && _stage(it) == 'published')
          {'id': it['id']},
    ],
    'canChangeScope': _canChangeScope(row, viewer),
  };

  /// 날짜순으로 넣고, 예정된 이력은 맨 뒤에 둔다.
  void _addHistory(Json activity, Json item) {
    final history = activity['history'] as List<Json>
      ..add({'id': _db.nextHistoryId(), ...item});
    int order(Json a, Json b) => switch ((a['at'], b['at'])) {
      (final String x, final String y) => x.compareTo(y),
      (null, null) => 0,
      (null, _) => 1,
      _ => -1,
    };
    history.sort(order);
  }

  Json _createActivity(Json viewer, Json body) {
    final now = DateTime.now();
    final activity = <String, dynamic>{
      'id': _db.nextId(_db.activities),
      'title': body['title'],
      'description': body['description'],
      'status': body['status'],
      'scope': body['scope'],
      'departmentId': body['departmentId'],
      'ownerId': body['ownerId'] ?? viewer['id'],
      'registeredAt': iso(now),
      'history': <Json>[],
      'plan': null,
    };
    _db.activities.insert(0, activity);
    for (final id in body['inquiryIds'] as List) {
      _linkInquiry(activity, _find(_db.inquiries, id as int));
    }
    if (body['firstRecord'] case final String title) {
      _addHistory(activity, {'kind': '추진', 'title': title, 'at': iso(now)});
    }
    _db.activityDrafts.remove(viewer['id']);
    return _activityDetail(activity, viewer);
  }

  void _linkInquiry(Json activity, Json inquiry) {
    inquiry['activityId'] = activity['id'];
    _addHistory(activity, {
      'kind': '질의',
      'title': '질의 #${inquiry['id']} 연결',
      'at': inquiry['submittedAt'],
      'link': {'label': '질의 보기', 'url': '/inquiries?id=${inquiry['id']}'},
    });
  }

  /* ---------- 질의 ---------- */

  bool _canView(Json inquiry, Json viewer) =>
      inquiry['scope'] == _public ||
      _isCouncil(viewer) ||
      inquiry['authorId'] == viewer['id'];

  Json _inquiry(int id, Json viewer) {
    final inquiry = _find(_db.inquiries, id);
    if (!_canView(inquiry, viewer)) throw _notFound;
    return inquiry;
  }

  Json _inquiryView(Json row, Json viewer) {
    final mine = row['authorId'] == viewer['id'];
    final author = !mine && row['anonymous'] == true
        ? null
        : _db.users.where((it) => it['id'] == row['authorId']).firstOrNull;
    final showAnswer = mine || _isCouncil(viewer);
    final likedBy = row['likedBy'] as Set<String>;
    final answer = row['answer'] as Json?;
    return {
      ...row,
      'likedBy': null,
      'authorId': null,
      'author': author?['name'],
      'authorClass': author == null
          ? null
          : classLabel(author['grade'] as int?, author['class'] as int?),
      'department': _department(row['departmentId']),
      'answer': showAnswer && answer != null
          ? {...answer, 'department': _department(answer['departmentId'])}
          : null,
      'rejectReason': showAnswer ? row['rejectReason'] : null,
      'likes': likedBy.length,
      'liked': likedBy.contains(viewer['id']),
      'mine': mine,
      'activity': _activityRef(row['activityId']),
    };
  }

  Json _answer(Json inquiry, Json body, Json viewer) {
    final status = body['status'] as String;
    if (inquiry['status'] == '처리 완료' || inquiry['status'] == '반려') {
      throw const _Failure(409);
    }
    final text = body['body'] as String?;
    final now = iso(DateTime.now());
    inquiry['departmentId'] = body['departmentId'] ?? inquiry['departmentId'];
    final dates = inquiry['statusDates'] as Json;
    if (status == '반려') {
      if (text == null) throw const _Failure(400);
      inquiry['rejectReason'] = text;
    } else if (text != null) {
      inquiry['answer'] = {
        'body': text,
        'at': now,
        'departmentId': inquiry['departmentId'],
      };
      dates['답변 완료'] ??= now;
    } else if (inquiry['answer'] == null) {
      throw const _Failure(400);
    }
    if (status != '답변 완료') dates[status] = now;
    inquiry['status'] = status;
    return _inquiryView(inquiry, viewer);
  }

  /* ---------- 설문 ---------- */

  static String _stage(Json survey) {
    final opens = survey['opensAt'] as String?;
    return survey['stage'] == 'published' &&
            opens != null &&
            DateTime.parse(opens).isAfter(DateTime.now())
        ? 'scheduled'
        : survey['stage'] as String;
  }

  bool _eligible(Json survey, Json user) =>
      survey['collectsClass'] != true ||
      (user['class'] != null &&
          (survey['grades'] as List).contains(user['grade']));

  Json _surveyView(Json row, Json viewer) {
    final closes = row['closesAt'] as String?;
    final closed =
        closes != null && !DateTime.parse(closes).isAfter(DateTime.now());
    final submitted = (row['respondents'] as Set).contains(viewer['id']);
    final grades = (row['grades'] as List).cast<int>();
    return {
      for (final key in ['id', 'title', 'intro', 'collectsClass'])
        key: row[key],
      'department': _department(row['departmentId']),
      'audience': grades.length == 3
          ? '전교생'
          : grades.map((grade) => '$grade학년').join(', '),
      'activity': _activityRef(row['activityId']),
      'opensAt': row['opensAt'],
      'closesAt': closes,
      'deadline': closes,
      'stage': _stage(row),
      'isClosed': _stage(row) == 'published' && closed,
      'questionCount': (row['questions'] as List).length,
      'responses': (row['answers'] as List).length,
      'target': demoStudentsPerGrade * grades.length,
      'myStatus': submitted ? 'submitted' : 'none',
      'canRespond':
          _stage(row) == 'published' &&
          !closed &&
          !submitted &&
          _eligible(row, viewer),
    };
  }

  Json _surveyDetail(Json row, Json viewer) => {
    ..._surveyView(row, viewer),
    'questions': row['questions'],
  };

  Json _results(Json survey, Json viewer) {
    final view = _surveyView(survey, viewer);
    final responses = survey['answers'] as List<Json>;
    final target = view['target'] as int;
    Json analyze(Json question) {
      final given = [
        for (final answers in responses)
          if (answers[question['id']] case final Object value
              when value != '' && !(value is List && value.isEmpty))
            value,
      ];
      final options = question['options'] as List?;
      int countOf(Object? option) => given
          .where((it) => it is List ? it.contains(option) : it == option)
          .length;
      return {
        'id': question['id'],
        'title': question['title'],
        'type': question['type'],
        'answered': given.length,
        if (options == null)
          'answers': given
        else
          'rows': [
            for (final option in options)
              {
                'label': option,
                'count': countOf(option),
                'ratio': given.isEmpty ? 0 : countOf(option) / given.length,
              },
          ],
      };
    }

    return {
      'survey': view,
      'respondents': responses.length,
      'target': target,
      'participationRate': target == 0 ? 0 : responses.length / target,
      'questions': [
        for (final question in survey['questions'] as List)
          analyze(question as Json),
      ],
    };
  }

  /* ---------- 업무 ---------- */

  Json _taskView(Json row, {bool logs = false}) => {
    ...row,
    'logs': logs ? row['logs'] : null,
    'activity': _activityRef(row['activityId']),
    'department': _department(row['departmentId']),
    'assignee': _person(row['assigneeId']),
    'assigner': _person(row['assignerId']),
  };

  Object? _tasks(
    String method,
    List<String> path,
    Map<String, String> query,
    Json body,
    Json viewer,
  ) {
    void log(Json task, String kind, String text, [String? status]) =>
        (task['logs'] as List<Json>).add({
          'at': iso(DateTime.now()),
          'kind': kind,
          'text': text,
          'status': status,
        });
    if (path.length == 1) {
      if (method == 'GET') {
        final rows =
            _db.tasks
                .where(
                  (it) =>
                      query['activityId'] == null ||
                      '${it['activityId']}' == query['activityId'],
                )
                .where(
                  (it) =>
                      query['mine'] != 'true' ||
                      it['assigneeId'] == viewer['id'],
                )
                .toList()
              ..sort(
                (a, b) =>
                    (a['dueAt'] as String).compareTo(b['dueAt'] as String),
              );
        // 완료일을 보여주려고 목록에도 기록을 싣는다.
        return _page(rows.map((it) => _taskView(it, logs: true)), query);
      }
      final task = <String, dynamic>{
        'assigneeId': viewer['id'],
        ...body,
        'id': _db.nextId(_db.tasks),
        'tag': null,
        'assignerId': viewer['id'],
        'logs': <Json>[],
      };
      log(
        task,
        '배정',
        '${_person(task['assigneeId'])?['name']}님에게 업무를 배정했어요.',
        task['status'] as String,
      );
      _db.tasks.add(task);
      return _taskView(task, logs: true);
    }
    final task = _find(_db.tasks, int.tryParse(path[1]) ?? 0);
    switch ((method, path.length)) {
      case ('GET', 2):
        break;
      case ('PATCH', 2):
        task.addAll(body);
        log(task, '수정', '업무 정보를 수정했어요.');
      case ('POST', 3):
        final status = body['status'] as String;
        final changed = task['status'] != status;
        task['status'] = status;
        log(task, changed ? '상태' : '기록', body['text'] as String, status);
      default:
        throw _notFound;
    }
    return _taskView(task, logs: true);
  }

  /* ---------- 홈·구성원 ---------- */

  Json _councilHome(Json viewer) {
    final now = DateTime.now();
    final weekAgo = now.subtract(const Duration(days: 7));
    bool since(Object? at, DateTime from) =>
        !DateTime.parse(at! as String).isBefore(from);
    final mine = _db.tasks
        .where((it) => it['assigneeId'] == viewer['id'])
        .where((it) => it['status'] != '완료')
        .toList();
    final pending = _db.inquiries.where((it) => it['status'] == '접수').toList();
    final recent = pending
        .where((it) => since(it['submittedAt'], weekAgo))
        .length;
    final surveys = _db.surveys.where((it) {
      final view = _surveyView(it, viewer);
      return view['stage'] == 'published' && view['isClosed'] == false;
    }).toList();
    return {
      'summary': {
        'checkToday': mine
            .where((it) => (it['dueAt'] as String).compareTo(day(3)) <= 0)
            .length,
        'newInquiries': recent,
      },
      'metrics': {
        'openSurveys': {
          'value': surveys.length,
          'startedThisWeek': surveys
              .where((it) => since(it['opensAt'], weekAgo))
              .length,
        },
        'pendingInquiries': {
          'value': pending.length,
          'receivedLast7Days': recent,
        },
        'activeActivities': {
          'value': _db.activities.where((it) => it['status'] == '추진 중').length,
          'completedThisMonth': _db.activities
              .where((it) => it['status'] == '완료')
              .length,
        },
        'myTasks': {
          'value': mine.length,
          'dueToday': mine.where((it) => it['dueAt'] == day(0)).length,
        },
      },
    };
  }

  Json _memberView(Json user) {
    final admin = (user['permissions'] as int) & Permission.admin != 0;
    return {
      ...user,
      'department': _department(user['departmentId']),
      'permission': admin
          ? '관리자'
          : user['role'] == 'head'
          ? '부서 관리'
          : '일반',
      'isAdmin': admin,
      'isStudentCouncil': _isCouncil(user),
    };
  }

  Json _changeMember(Json user, String what, String method, Json body) {
    void clear() =>
        user.addAll({'departmentId': null, 'role': null, 'position': null});
    if (what == 'council') {
      final permissions = user['permissions'] as int;
      if (body['isStudentCouncil'] as bool) {
        user['permissions'] = permissions | Permission.council;
      } else {
        user['permissions'] = permissions & ~Permission.council;
        clear();
      }
    } else if (method == 'DELETE') {
      clear();
    } else {
      user.addAll(body);
    }
    return _memberView(user);
  }

  String _departmentName(Json body) {
    final name = body['name'] as String;
    if (_db.departments.any((it) => it['name'] == name)) {
      throw const _Failure(409, '이미 있는 부서 이름이에요.');
    }
    return name;
  }
}
