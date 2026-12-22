import '../../core/api_client.dart';
import '../../core/api_error.dart';
import '../../core/format.dart';
import '../../core/services.dart';

/// 업무 API (백엔드 /tasks, 학생회만). 진행 기록(배정·수정)과 연결 활동의 추진 이력은 서버가 남긴다.

/// 업무 상태. 업무 보드의 순서이기도 하다.
const taskStatuses = ['예정됨', '진행 중', '검토 요청', '완료'];

class TaskLog {
  TaskLog.fromJson(Json json)
    : at = parseDate(json['at'] as String),
      kind = json['kind'] as String,
      text = json['text'] as String,
      status = json['status'] as String?;

  final DateTime at;
  final String kind;
  final String text;

  /// 상태를 바꾼 기록이면 바뀐 뒤 상태
  final String? status;
}

class Task {
  Task.fromJson(Json json)
    : id = json['id'] as int,
      title = json['title'] as String,
      tag = json['tag'] as String?,
      activity = switch (json['activity']) {
        {'id': final int id, 'title': final String title} => (
          id: id,
          title: title,
        ),
        _ => null,
      },
      assigner = (json['assigner'] as Json?)?['name'] as String?,
      department = (json['department'] as Json?)?['name'] as String?,
      departmentId = (json['department'] as Json?)?['id'] as int?,
      assignee = (json['assignee'] as Json?)?['name'] as String?,
      assigneeId = (json['assignee'] as Json?)?['id'] as String?,
      startAt = DateTime.parse(json['startAt'] as String),
      dueAt = DateTime.parse(json['dueAt'] as String),
      status = json['status'] as String,
      logs = [
        for (final log in json['logs'] as List? ?? const [])
          TaskLog.fromJson(log as Json),
      ];

  final int id;
  final String title;

  /// 활동이 없을 때 카드에 보이는 태그 (행사, 회의, 홍보 …)
  final String? tag;
  final ({int id, String title})? activity;
  final String? assigner;
  final String? department;
  final int? departmentId;
  final String? assignee;
  final String? assigneeId;

  /// 날짜만 있다 (서울 기준).
  final DateTime startAt;
  final DateTime dueAt;
  final String status;

  /// 오래된 기록이 앞. 목록에서는 비어 있다.
  final List<TaskLog> logs;

  bool get done => status == '완료';

  /// 마감까지 남은 날. 오늘 마감이면 0, 지났으면 음수.
  int daysUntilDue([DateTime? now]) => dayDiff(now ?? DateTime.now(), dueAt);

  /// 카드 아래 날짜: 11.20 마감, 오늘 마감, 11.06 완료
  String dueLabel([DateTime? now]) {
    if (done) {
      final at = logs.where((log) => log.status == '완료').lastOrNull?.at;
      return '${shortDate(at ?? dueAt)} 완료';
    }
    return daysUntilDue(now) == 0 ? '오늘 마감' : '${shortDate(dueAt)} 마감';
  }

  /// 오늘 마감이거나 마감이 지났으면 강조
  bool isDueSoon([DateTime? now]) => !done && daysUntilDue(now) <= 0;

  /// 카드 태그: 활동에 연결됐으면 활동 #024, 아니면 업무 태그
  String? get label =>
      activity == null ? tag : '활동 ${activityNo(activity!.id)}';
}

/// 업무 목록 (마감일순)
Future<List<Task>> listTasks({int? activityId, bool mine = false}) async =>
    (await api.listAll('/tasks', {
      'activityId': ?activityId,
      if (mine) 'mine': true,
    })).map(Task.fromJson).toList();

Future<Task> getTask(int id) async => Task.fromJson(
  await orNotFound(api.get('/tasks/$id'), '업무를 찾을 수 없습니다.') as Json,
);

/// 업무 배정과 수정에 보내는 내용
class TaskInput {
  const TaskInput({
    required this.title,
    required this.activityId,
    required this.departmentId,
    required this.assigneeId,
    required this.startAt,
    required this.dueAt,
  });

  final String title;
  final int? activityId;
  final int? departmentId;

  /// 비우면 서버가 정한다 (배정) 또는 그대로 둔다 (수정)
  final String assigneeId;
  final DateTime startAt;
  final DateTime dueAt;

  Json toJson() => {
    'title': title.trim(),
    'activityId': activityId,
    'departmentId': departmentId,
    if (assigneeId.isNotEmpty) 'assigneeId': assigneeId,
    'startAt': isoDay(startAt),
    'dueAt': isoDay(dueAt),
  };
}

Future<int> createTask(TaskInput input, String status) async {
  final created =
      await api.post('/tasks', {...input.toJson(), 'status': status}) as Json;
  return created['id'] as int;
}

Future<void> updateTask(int id, TaskInput input) =>
    api.request('PATCH', '/tasks/$id', body: input.toJson());

/// 기록 추가. 한 줄 내용과 그때의 상태를 남기고, 그 상태를 업무의 현재 상태로 삼는다.
Future<void> addTaskLog(int id, String status, String text) =>
    api.post('/tasks/$id/logs', {'text': text.trim(), 'status': status});

/// 홈 "나의 업무" 체크: 완료로 바꾸거나 진행 중으로 되돌린다.
Future<void> setTaskDone(int id, bool done, String by) => addTaskLog(
  id,
  done ? '완료' : '진행 중',
  done ? '${withIGa(by)} 업무를 완료했어요.' : '${withIGa(by)} 업무를 다시 열었어요.',
);
