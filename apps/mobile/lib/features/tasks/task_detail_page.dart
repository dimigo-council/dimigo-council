import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../kit/kit.dart';
import '../activities/activity_widgets.dart';
import '../status.dart';
import '../surveys/surveys_api.dart';
import 'task_widgets.dart';
import 'tasks_api.dart';

typedef _Data = ({Task task, List<Task> siblings, List<Survey> surveys});

/// 업무 상세: 개요, 진행 기록과 기록 추가, 같은 활동의 업무와 설문
class TaskDetailPage extends StatelessWidget {
  const TaskDetailPage({super.key, required this.id});

  final int id;

  Future<_Data> _load() async {
    final task = await getTask(id);
    final activityId = task.activity?.id;
    if (activityId == null) {
      return (task: task, siblings: const <Task>[], surveys: const <Survey>[]);
    }
    final (siblings, surveys) = await (
      listTasks(activityId: activityId),
      listSurveys(),
    ).wait;
    return (
      task: task,
      siblings: siblings,
      surveys: surveys
          .where((item) => item.activity?.id == activityId)
          .toList(),
    );
  }

  @override
  Widget build(BuildContext context) => SubPage(
    title: '업무 #$id',
    actions: [
      KitTextButton('수정', onTap: () => open(context, '/work/tasks/$id/edit')),
    ],
    body: AsyncView(
      load: _load,
      builder: (context, data) {
        final task = data.task;
        final activity = task.activity;
        return PageBody(
          children: [
            KitCard(
              children: [
                Align(
                  alignment: Alignment.centerLeft,
                  child: KitBadge(task.status, tone: taskTone(task.status)),
                ),
                KText(
                  task.title,
                  header: true,
                  style: KitText.title.strong.on(context.colors.glyph),
                ),
                const KitDivider(),
                FactLine(KitIcons.groups, '담당 부서', task.department ?? '없음'),
                FactLine(KitIcons.person, '담당자', task.assignee ?? '없음'),
                FactLine(KitIcons.personAdd, '배정자', task.assigner ?? '없음'),
                FactLine(KitIcons.calendarToday, '시작', fullDate(task.startAt)),
                FactLine(KitIcons.calendarToday, '마감', fullDate(task.dueAt)),
                if (activity != null)
                  FactLine(
                    KitIcons.link,
                    '활동',
                    '${activityNo(activity.id)} ${activity.title}',
                    onTap: () =>
                        open(context, '/work/activities/${activity.id}'),
                  ),
              ],
            ),
            KitCard(
              title: '진행 기록',
              spacing: Gap.s400,
              children: [
                Timeline([
                  for (final (index, log) in task.logs.indexed)
                    TimelineItem(
                      date: shortDate(log.at),
                      badge: log.kind,
                      title: log.text,
                      state: index == task.logs.length - 1
                          ? TimelineState.current
                          : TimelineState.done,
                    ),
                ]),
                const KitDivider(),
                _LogForm(task),
              ],
            ),
            if (activity != null)
              ActivityTasksCard(
                activityId: activity.id,
                tasks: data.siblings,
                currentId: task.id,
              ),
            KitCard(
              title: '연결된 설문',
              children: [
                if (data.surveys.isEmpty)
                  NoteText(
                    activity == null ? '활동에 연결되지 않은 업무예요.' : '연결된 활동에 설문이 없어요.',
                  ),
                for (final survey in data.surveys)
                  SurveyMiniRow(survey, council: true),
              ],
            ),
          ],
        );
      },
    ),
  );
}

/// 기록 추가: 상태와 바뀐 내용 한 줄. 남긴 상태가 업무의 현재 상태가 된다.
class _LogForm extends StatefulWidget {
  const _LogForm(this.task);

  final Task task;

  @override
  State<_LogForm> createState() => _LogFormState();
}

class _LogFormState extends State<_LogForm> with ActionState {
  final _text = TextEditingController();
  late String _status = widget.task.status;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_text.text.trim().isEmpty) return;
    final done = await run(
      () => addTaskLog(widget.task.id, _status, _text.text),
      fallback: '기록하지 못했어요.',
    );
    if (done && mounted) {
      FocusScope.of(context).unfocus();
      setState(_text.clear);
    }
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    spacing: Gap.s300,
    children: [
      Text('기록 추가', style: KitText.callout.strong.on(context.colors.glyph)),
      FilterChips(
        items: {for (final status in taskStatuses) status: status},
        value: _status,
        onChanged: (value) => setState(() => _status = value),
      ),
      KitInput(
        controller: _text,
        semanticLabel: '바뀐 내용',
        placeholder: '바뀐 내용을 한 줄로 적어 주세요',
        maxLength: 100,
        textInputAction: TextInputAction.done,
        onSubmitted: _submit,
        onChanged: (_) => setState(() {}),
      ),
      if (error case final error?) KitBanner(error, tone: BannerTone.negative),
      KitButton(
        '기록',
        tone: ButtonTone.accent,
        solid: true,
        expand: true,
        onTap: _text.text.trim().isEmpty || busy ? null : _submit,
      ),
    ],
  );
}
