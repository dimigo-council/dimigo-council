import 'dart:async';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_client.dart';
import '../../core/format.dart';
import '../../core/services.dart';
import '../../kit/kit.dart';
import '../activities/activities_api.dart';
import '../activities/activity_widgets.dart';
import '../surveys/surveys_api.dart';
import '../tasks/tasks_api.dart';
import 'home_widgets.dart';

/// 학생회 홈. 숫자는 서버가 세고, 목록은 목록 API에서 받는다.
class CouncilHomePage extends StatelessWidget {
  const CouncilHomePage({super.key});

  Future<(Json, List<Activity>, List<Survey>, List<Task>)> _load() async {
    final (home, activities, surveys, tasks) = await (
      api.get('/home/council'),
      listActivities(hideOnHold: true),
      listSurveys(),
      listTasks(mine: true),
    ).wait;
    return (home as Json, activities, surveys, tasks);
  }

  @override
  Widget build(BuildContext context) => AsyncView(
    load: _load,
    builder: (context, data) {
      final (home, activities, surveys, tasks) = data;
      final summary = home['summary'] as Json;
      final metrics = home['metrics'] as Json;
      int count(String metric, String key) =>
          (metrics[metric] as Json)[key] as int;
      return PageBody(
        spacing: Gap.s550,
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 40),
        children: [
          Greeting(
            '오늘 확인할 업무 ${summary['checkToday']}건과 '
            '새로 접수된 질의 ${summary['newInquiries']}건이 있어요.',
          ),
          Column(
            spacing: Gap.s200,
            children: [
              _MetricRow(
                _Metric(
                  '진행 중인 설문',
                  count('openSurveys', 'value'),
                  '이번 주 새로 시작 ${count('openSurveys', 'startedThisWeek')}건',
                  path: '/work/surveys',
                ),
                _Metric(
                  '처리 대기 질의',
                  count('pendingInquiries', 'value'),
                  '최근 7일 ${count('pendingInquiries', 'receivedLast7Days')}건 접수',
                  path: '/work/inquiries',
                ),
              ),
              _MetricRow(
                _Metric(
                  '추진 중인 활동',
                  count('activeActivities', 'value'),
                  '이번 달 완료 ${count('activeActivities', 'completedThisMonth')}건',
                  path: '/work/activities',
                ),
                _Metric(
                  '나의 업무',
                  count('myTasks', 'value'),
                  '오늘 마감 ${count('myTasks', 'dueToday')}건',
                  path: '/work/tasks',
                ),
              ),
            ],
          ),
          _MyTasksCard(tasks),
          UrgentSurveyCard(surveys: surveys, council: true),
          ActivityStatusSection(
            activities: activities,
            onMore: () => context.go('/work/activities'),
            onOpen: (activity) =>
                open(context, '/work/activities/${activity.id}'),
          ),
        ],
      );
    },
  );
}

class _MetricRow extends StatelessWidget {
  const _MetricRow(this.left, this.right);

  final _Metric left;
  final _Metric right;

  @override
  Widget build(BuildContext context) => IntrinsicHeight(
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: Gap.s200,
      children: [
        Expanded(child: left),
        Expanded(child: right),
      ],
    ),
  );
}

class _Metric extends StatelessWidget {
  const _Metric(this.label, this.value, this.note, {required this.path});

  final String label;
  final int value;
  final String note;
  final String path;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return MergeSemantics(
      child: Pressable(
        radius: Corner.xl,
        onTap: () => context.go(path),
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: c.background,
            borderRadius: Corner.xl,
            border: Border.all(color: c.outline),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: Gap.s100,
            children: [
              Text(label, style: KitText.callout.on(c.glyphSecondary)),
              Text.rich(
                TextSpan(
                  text: '$value',
                  children: [
                    TextSpan(
                      text: ' 건',
                      style: KitText.callout.on(c.glyphSecondary),
                    ),
                  ],
                ),
                style: KitText.title.strong.on(c.glyph),
              ),
              KText(note, style: KitText.footnote.on(c.glyphSecondary)),
            ],
          ),
        ),
      ),
    );
  }
}

String _dueText(Task task) {
  if (task.done) return '완료';
  final days = task.daysUntilDue();
  if (days == 0) return '오늘';
  return days < 0 ? '${shortDate(task.dueAt)} 지남' : shortDate(task.dueAt);
}

class _MyTasksCard extends StatefulWidget {
  const _MyTasksCard(this.tasks);

  final List<Task> tasks;

  @override
  State<_MyTasksCard> createState() => _MyTasksCardState();
}

class _MyTasksCardState extends State<_MyTasksCard> with ActionState {
  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    // 할 일을 마감 순으로 먼저, 끝난 업무는 아래에 하나만 남긴다.
    final done = widget.tasks.where((task) => task.done).lastOrNull;
    final shown = [...widget.tasks.where((task) => !task.done).take(3), ?done];
    return KitCard(
      title: '나의 업무',
      aside: KitTextButton(
        '업무 보드',
        small: true,
        trailingIcon: KitIcons.arrowForwardIos,
        onTap: () => context.go('/work/tasks'),
      ),
      spacing: Gap.s50,
      children: [
        if (shown.isEmpty) const NoteText('맡은 업무가 없어요.'),
        for (final task in shown)
          Row(
            children: [
              Expanded(
                child: CheckRow(
                  label: task.title,
                  checked: task.done,
                  done: task.done,
                  onChanged: busy
                      ? null
                      : (value) => unawaited(
                          run(
                            () => setTaskDone(
                              task.id,
                              value,
                              session.current?.name ?? '',
                            ),
                            fallback: '바꾸지 못했어요.',
                          ),
                        ),
                ),
              ),
              Pressable(
                radius: Corner.s,
                label: '${task.title} 상세',
                onTap: () => open(context, '/work/tasks/${task.id}'),
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(8, 13, 0, 13),
                  child: Row(
                    spacing: Gap.s50,
                    children: [
                      Text(
                        _dueText(task),
                        style: KitText.footnote.strong.on(
                          task.isDueSoon() ? c.onAccentSoft : c.glyphSecondary,
                        ),
                      ),
                      KitIcon(
                        KitIcons.arrowForwardIos,
                        size: 14,
                        color: c.glyphQuaternary,
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        if (error case final error?)
          KitBanner(error, tone: BannerTone.negative),
      ],
    );
  }
}
