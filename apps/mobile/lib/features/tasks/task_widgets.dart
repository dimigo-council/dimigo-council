import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../kit/kit.dart';
import '../activities/activity_widgets.dart';
import '../surveys/surveys_api.dart';
import 'tasks_api.dart';

/// 아이콘과 이름, 값 한 줄 (담당자, 마감일 …)
class FactLine extends StatelessWidget {
  const FactLine(this.icon, this.name, this.value, {super.key, this.onTap});

  final String icon;
  final String name;
  final String value;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final row = Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 2, right: 6),
          child: KitIcon(icon, size: 16, color: c.glyphSecondary),
        ),
        SizedBox(
          width: 72,
          child: Text(name, style: KitText.callout.weak.on(c.glyphSecondary)),
        ),
        Expanded(
          child: KText(
            value,
            style: KitText.callout.on(onTap == null ? c.glyph : c.onAccentSoft),
          ),
        ),
      ],
    );
    return onTap == null
        ? row
        : Pressable(onTap: onTap, radius: Corner.s, child: row);
  }
}

/// 카드 안의 작은 목록 한 줄
class MiniRow extends StatelessWidget {
  const MiniRow({
    super.key,
    required this.title,
    required this.onTap,
    this.leading,
    this.aside,
    this.muted = false,
    this.meta,
  });

  final String title;
  final VoidCallback? onTap;
  final Widget? leading;
  final Widget? aside;
  final String? meta;

  /// 끝난 일
  final bool muted;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Pressable(
      onTap: onTap,
      radius: Corner.s,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 44),
        child: Row(
          spacing: Gap.s300,
          children: [
            ?leading,
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  KText(
                    title,
                    style: KitText.callout
                        .on(muted ? c.glyphSecondary : c.glyph)
                        .copyWith(
                          decoration: muted ? TextDecoration.lineThrough : null,
                        ),
                  ),
                  if (meta case final meta?)
                    KText(meta, style: KitText.footnote.on(c.glyphSecondary)),
                ],
              ),
            ),
            ?aside,
          ],
        ),
      ),
    );
  }
}

/// "활동 #024의 업무" 카드. [currentId]는 지금 보고 있는 업무.
class ActivityTasksCard extends StatelessWidget {
  const ActivityTasksCard({
    super.key,
    required this.activityId,
    required this.tasks,
    this.currentId,
  });

  final int activityId;
  final List<Task> tasks;
  final int? currentId;

  @override
  Widget build(BuildContext context) => KitCard(
    title: '활동 ${activityNo(activityId)}의 업무',
    aside: tasks.isEmpty
        ? null
        : AsideText(
            '${tasks.where((task) => task.done).length} / ${tasks.length} 완료',
          ),
    spacing: Gap.s100,
    children: [
      if (tasks.isEmpty) const NoteText('배정된 업무가 없어요.'),
      for (final task in tasks)
        MiniRow(
          title: task.title,
          muted: task.done,
          leading: Semantics(
            label: task.status,
            child: CheckMark(checked: task.done),
          ),
          aside: AsideText(task.assignee ?? '담당자 없음'),
          onTap: task.id == currentId
              ? null
              : () => open(context, '/work/tasks/${task.id}'),
        ),
    ],
  );
}

/// 연결된 설문 한 줄. 학생회는 결과로, 학생은 설문으로 간다.
class SurveyMiniRow extends StatelessWidget {
  const SurveyMiniRow(this.survey, {super.key, required this.council});

  final Survey survey;
  final bool council;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return MiniRow(
      title: survey.title,
      meta: '${survey.closesText} 마감 · ${survey.questionCount}문항',
      leading: Container(
        width: 40,
        height: 40,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: c.translucentTertiary,
          borderRadius: Corner.m,
        ),
        child: KitIcon(KitIcons.assignment, color: c.glyphSecondary),
      ),
      aside: council
          ? KitIcon(
              KitIcons.arrowForwardIos,
              size: 16,
              color: c.glyphQuaternary,
            )
          : KitBadge(
              survey.isClosed ? '마감' : '진행 중',
              tone: survey.isClosed ? BadgeTone.grayscale : BadgeTone.info,
            ),
      onTap: () => open(
        context,
        council
            ? '/work/surveys/${survey.id}/results'
            : '/surveys/${survey.id}',
      ),
    );
  }
}
