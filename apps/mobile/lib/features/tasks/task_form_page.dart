import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/services.dart';
import '../../kit/kit.dart';
import '../activities/activities_api.dart';
import '../members/members_api.dart';
import 'tasks_api.dart';

typedef _Data = ({
  Task? task,
  List<Activity> activities,
  List<Member> members,
  List<DepartmentRef> departments,
});

Future<_Data> _load(int? taskId) async {
  final task = taskId == null ? null : await getTask(taskId);
  final (activities, members, departments) = await (
    listActivities(),
    listMembers(),
    listDepartments(),
  ).wait;
  return (
    task: task,
    // 새 업무는 끝나지 않은 활동에만 연결한다.
    activities: task == null
        ? activities.where((item) => item.status != '완료').toList()
        : activities,
    members: members,
    departments: departments,
  );
}

/// 업무 추가. 활동 상세의 "업무 배정"은 [activityId]로 그 활동을 골라 둔다.
class TaskNewPage extends StatelessWidget {
  const TaskNewPage({super.key, this.activityId});

  final int? activityId;

  @override
  Widget build(BuildContext context) => SubPage(
    title: '업무 추가',
    body: AsyncView(
      load: () => _load(null),
      builder: (context, data) => _TaskForm(data, activityId: activityId),
    ),
  );
}

/// 업무 수정
class TaskEditPage extends StatelessWidget {
  const TaskEditPage({super.key, required this.id});

  final int id;

  @override
  Widget build(BuildContext context) => SubPage(
    title: '업무 수정',
    body: AsyncView(
      load: () => _load(id),
      builder: (context, data) => _TaskForm(data),
    ),
  );
}

class _TaskForm extends StatefulWidget {
  const _TaskForm(this.data, {this.activityId});

  final _Data data;
  final int? activityId;

  @override
  State<_TaskForm> createState() => _TaskFormState();
}

class _TaskFormState extends State<_TaskForm> with ActionState {
  late final Task? _task = widget.data.task;
  late String _title = _task?.title ?? '';
  late int? _activityId = _task == null
      ? widget.data.activities
            .where((item) => item.id == widget.activityId)
            .firstOrNull
            ?.id
      : _task.activity?.id;
  late int? _departmentId = _task == null
      ? widget.data.departments
            .where((item) => item.name == session.current?.department)
            .firstOrNull
            ?.id
      : _task.departmentId;
  late String _assigneeId = _task == null
      ? widget.data.members
                .where((item) => item.id == session.current?.id)
                .firstOrNull
                ?.id ??
            ''
      : _task.assigneeId ?? '';
  late DateTime _start = _task?.startAt ?? dayOf(DateTime.now());
  late DateTime _due =
      _task?.dueAt ?? dayOf(DateTime.now()).add(const Duration(days: 7));
  String _status = '예정됨';
  String? _titleError;
  String? _dueError;

  Future<void> _submit() async {
    setState(() {
      _titleError = _title.trim().isEmpty ? '업무 제목을 적어주세요.' : null;
      _dueError = dayDiff(_start, _due) < 0 ? '마감일은 시작일과 같거나 뒤여야 해요.' : null;
    });
    if (_titleError != null || _dueError != null) return;
    final input = TaskInput(
      title: _title,
      activityId: _activityId,
      departmentId: _departmentId,
      assigneeId: _assigneeId,
      startAt: _start,
      dueAt: _due,
    );
    final task = _task;
    late int id;
    final done = await run(() async {
      if (task == null) {
        id = await createTask(input, _status);
      } else {
        await updateTask(task.id, input);
      }
    }, fallback: '저장하지 못했습니다. 잠시 후 다시 시도해주세요.');
    if (!done || !mounted) return;
    task == null ? context.pushReplacement('/work/tasks/$id') : context.pop();
  }

  @override
  Widget build(BuildContext context) => PageBody(
    bottom: [
      KitButton(
        _task == null ? '업무 저장' : '저장',
        size: ButtonSize.large,
        tone: ButtonTone.accent,
        solid: true,
        expand: true,
        onTap: busy ? null : _submit,
      ),
    ],
    children: [
      if (error case final error?) KitBanner(error, tone: BannerTone.negative),
      KitCard(
        title: '업무 정보',
        spacing: Gap.s550,
        children: [
          Field(
            label: '업무 제목',
            error: _titleError,
            child: KitInput(
              initialValue: _title,
              semanticLabel: '업무 제목',
              maxLength: 60,
              error: _titleError != null,
              onChanged: (value) {
                _title = value;
                if (_titleError != null) setState(() => _titleError = null);
              },
            ),
          ),
          SelectField<int?>(
            label: '연결된 활동',
            items: {
              null: '연결 안함',
              // 목록에 없는 활동(예: 지워진 활동)이 연결돼 있어도 이름을 보여준다.
              if (_task?.activity case (:final id, :final title)?)
                id: '활동 ${activityNo(id)} · $title',
              for (final item in widget.data.activities)
                item.id: '활동 ${activityNo(item.id)} · ${item.title}',
            },
            value: _activityId,
            onChanged: (value) => setState(() => _activityId = value),
          ),
        ],
      ),
      KitCard(
        title: '담당 및 일정',
        spacing: Gap.s550,
        children: [
          SelectField<int?>(
            label: '담당 부서',
            items: {
              null: '부서 없음',
              for (final item in widget.data.departments) item.id: item.name,
            },
            value: _departmentId,
            onChanged: (value) => setState(() => _departmentId = value),
          ),
          SelectField(
            label: '담당자',
            items: {
              if (_assigneeId.isEmpty)
                '': _task == null ? '나 (배정자)' : '담당자 없음'
              // 학생회에서 빠진 사람이 담당자여도 이름을 보여준다.
              else
                _assigneeId: _task?.assignee ?? '',
              for (final member in widget.data.members) member.id: member.label,
            },
            value: _assigneeId,
            onChanged: (value) => setState(() => _assigneeId = value),
          ),
          DateField(
            label: '시작일',
            value: _start,
            onChanged: (value) => setState(() {
              _start = value;
              _dueError = null;
            }),
          ),
          DateField(
            label: '마감일',
            value: _due,
            first: _start,
            error: _dueError,
            onChanged: (value) => setState(() {
              _due = value;
              _dueError = null;
            }),
          ),
          if (_task == null)
            Field(
              label: '상태',
              hint: '시작일은 오늘 날짜로 채워져요. 상태는 업무 상세에서도 바꿀 수 있어요.',
              child: FilterChips(
                items: {for (final status in taskStatuses) status: status},
                value: _status,
                onChanged: (value) => setState(() => _status = value),
              ),
            )
          else
            const NoteText('바꾼 내용은 진행 기록에 자동으로 남아요.'),
        ],
      ),
    ],
  );
}
