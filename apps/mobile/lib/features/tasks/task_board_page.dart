import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/services.dart';
import '../../kit/kit.dart';
import '../activities/activity_widgets.dart';
import '../members/members_api.dart';
import 'tasks_api.dart';

/// 업무 보드. 웹의 열(예정됨 · 진행 중 · 검토 요청 · 완료)을 위에서 아래로 쌓는다.
class TaskBoardPage extends StatefulWidget {
  const TaskBoardPage({super.key});

  @override
  State<TaskBoardPage> createState() => _TaskBoardPageState();
}

class _TaskBoardPageState extends State<TaskBoardPage> {
  bool _mine = true;
  int? _departmentId;
  int? _activityId;

  Future<(List<Task>, List<DepartmentRef>)> _load() =>
      (listTasks(), listDepartments()).wait;

  @override
  Widget build(BuildContext context) => AsyncView(
    load: _load,
    builder: (context, data) {
      final (tasks, departments) = data;
      final visible = tasks
          .where((item) => !_mine || item.assigneeId == session.current?.id)
          .where(
            (item) =>
                _departmentId == null || item.departmentId == _departmentId,
          )
          .where(
            (item) => _activityId == null || item.activity?.id == _activityId,
          )
          .toList();
      return PageBody(
        spacing: Gap.s500,
        children: [
          PageHeading(
            '업무',
            actions: [
              KitButton(
                '업무 추가',
                icon: KitIcons.add,
                tone: ButtonTone.accent,
                solid: true,
                onTap: () => open(context, '/work/tasks/new'),
              ),
            ],
          ),
          FilterChips(
            items: const {true: '내 업무', false: '전체 업무'},
            value: _mine,
            onChanged: (value) => setState(() => _mine = value),
            trailing: [
              ChipSelect<int?>(
                title: '부서',
                active: _departmentId != null,
                items: {
                  null: '부서: 전체',
                  for (final item in departments) item.id: '부서: ${item.name}',
                },
                value: _departmentId,
                onChanged: (value) => setState(() => _departmentId = value),
              ),
              ChipSelect<int?>(
                title: '활동',
                active: _activityId != null,
                items: {
                  null: '활동: 전체',
                  for (final task in tasks)
                    if (task.activity case (:final id, :final title))
                      id: '활동: ${activityNo(id)} $title',
                },
                value: _activityId,
                onChanged: (value) => setState(() => _activityId = value),
              ),
            ],
          ),
          for (final status in taskStatuses)
            _Section(
              status,
              visible.where((item) => item.status == status).toList(),
            ),
        ],
      );
    },
  );
}

class _Section extends StatelessWidget {
  const _Section(this.status, this.tasks);

  final String status;
  final List<Task> tasks;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final dot = switch (status) {
      '진행 중' => KitColors.accent,
      '검토 요청' => KitColors.info,
      '완료' => KitColors.positive,
      _ => c.glyphTertiary,
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: Gap.s200,
      children: [
        MergeSemantics(
          child: Row(
            spacing: Gap.s200,
            children: [
              DecoratedBox(
                decoration: BoxDecoration(color: dot, shape: BoxShape.circle),
                child: const SizedBox.square(dimension: 8),
              ),
              KText(
                status,
                header: true,
                style: KitText.callout.strong.on(c.glyph),
              ),
              AsideText('${tasks.length}'),
            ],
          ),
        ),
        if (tasks.isEmpty)
          Container(
            padding: const EdgeInsets.symmetric(vertical: 16),
            alignment: Alignment.center,
            decoration: BoxDecoration(
              borderRadius: Corner.l,
              color: c.translucentTertiary,
            ),
            child: const AsideText('업무가 없어요'),
          ),
        for (final task in tasks) _TaskCard(task),
      ],
    );
  }
}

class _TaskCard extends StatelessWidget {
  const _TaskCard(this.task);

  final Task task;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final due = task.isDueSoon() ? c.onAccentSoft : c.glyphSecondary;
    return Opacity(
      opacity: task.done ? 0.65 : 1,
      child: Pressable(
        radius: Corner.l,
        onTap: () => open(context, '/work/tasks/${task.id}'),
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: c.background,
            borderRadius: Corner.l,
            border: Border.all(color: c.outline),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: Gap.s200,
            children: [
              if (task.label case final label?) KitBadge(label, small: true),
              KText(task.title, style: KitText.body.strong.on(c.glyph)),
              Row(
                spacing: Gap.s100,
                children: [
                  KitIcon(KitIcons.calendarToday, size: 16, color: due),
                  Text(task.dueLabel(), style: KitText.footnote.on(due)),
                  if (task.assignee case final assignee?)
                    Expanded(
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.end,
                        spacing: Gap.s100,
                        children: [
                          const PersonAvatar(size: 20),
                          Flexible(child: AsideText(assignee)),
                        ],
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
