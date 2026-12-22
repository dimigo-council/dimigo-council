import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/api_error.dart';
import '../../core/config.dart';
import '../../core/format.dart';
import '../../kit/kit.dart';
import '../inquiries/inquiries_api.dart';
import '../status.dart';
import '../surveys/surveys_api.dart';
import '../tasks/task_widgets.dart';
import '../tasks/tasks_api.dart';
import 'activities_api.dart';
import 'activity_widgets.dart';

typedef _Data = ({
  Activity activity,
  List<Inquiry> inquiries,
  List<Survey> surveys,
  List<Task> tasks,
});

/// 활동 상세: 개요, 추진 이력, 계획서, (학생회) 업무·공개 범위, 연결된 질의와 설문
class ActivityDetailPage extends StatelessWidget {
  const ActivityDetailPage({
    super.key,
    required this.id,
    required this.council,
  });

  final int id;
  final bool council;

  Future<_Data> _load() async {
    final (activity, tasks) = await (
      getActivity(id, publicOnly: !council),
      council ? listTasks(activityId: id) : Future.value(<Task>[]),
    ).wait.catchError(_firstError);
    final (inquiries, surveys) = await (
      Future.wait(activity.visibleInquiryIds.map(getInquiry)),
      activity.visibleSurveyIds.isEmpty
          ? Future.value(<Survey>[])
          : listSurveys(),
    ).wait;
    return (
      activity: activity,
      inquiries: inquiries,
      surveys: surveys
          .where((item) => activity.visibleSurveyIds.contains(item.id))
          .toList(),
      tasks: tasks,
    );
  }

  /// 없는 활동이면 "여러 요청 실패"가 아니라 그 이유를 보여준다.
  static Never _firstError(Object error) => throw error is ParallelWaitError
      ? switch (error.errors) {
          (final AsyncError first, _) => first.error,
          (_, final AsyncError second) => second.error,
          _ => error,
        }
      : error;

  @override
  Widget build(BuildContext context) => SubPage(
    title: '활동',
    actions: [
      if (AppConfig.webOrigin.isNotEmpty)
        KitIconButton(
          KitIcons.share,
          label: '공유',
          size: 22,
          onTap: () => unawaited(
            SharePlus.instance.share(
              ShareParams(
                uri: Uri.parse(
                  '${AppConfig.webOrigin}${basePath(council, '/activities/$id')}',
                ),
              ),
            ),
          ),
        ),
    ],
    body: AsyncView(
      load: _load,
      builder: (context, data) => PageBody(
        bottom: [
          if (council)
            KitButton(
              '업무 배정',
              icon: KitIcons.personAdd,
              size: ButtonSize.large,
              tone: ButtonTone.accent,
              solid: true,
              expand: true,
              onTap: () => open(context, '/work/tasks/new?activity=$id'),
            ),
        ],
        children: [
          _HeadCard(data.activity, data.inquiries, council: council),
          _HistoryCard(data.activity, council: council),
          _PlanCard(data.activity),
          if (council) ActivityTasksCard(activityId: id, tasks: data.tasks),
          if (council) _ScopeCard(data.activity),
          if (data.inquiries.isNotEmpty)
            KitCard(
              title: '연결된 질의',
              children: [
                for (final inquiry in data.inquiries)
                  MiniRow(
                    title: '#${inquiry.id} ${inquiry.title}',
                    aside: KitBadge(
                      inquiry.status,
                      small: true,
                      tone: inquiryTone(inquiry.status),
                    ),
                    onTap: () => open(
                      context,
                      basePath(council, '/inquiries/${inquiry.id}'),
                    ),
                  ),
              ],
            ),
          KitCard(
            title: '연결된 설문',
            children: [
              if (data.surveys.isEmpty) const NoteText('연결된 설문이 없어요.'),
              for (final survey in data.surveys)
                SurveyMiniRow(survey, council: council),
            ],
          ),
        ],
      ),
    ),
  );
}

class _HeadCard extends StatelessWidget {
  const _HeadCard(this.activity, this.inquiries, {required this.council});

  final Activity activity;
  final List<Inquiry> inquiries;
  final bool council;

  String _inquiryText(int id) {
    final inquiry = inquiries.where((item) => item.id == id).firstOrNull;
    return inquiry == null ? '#$id' : '#$id · 공감 ${inquiry.likes}';
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return KitCard(
      children: [
        Wrap(
          spacing: Gap.s150,
          runSpacing: Gap.s100,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            KitBadge(activity.status, tone: activityTone(activity.status)),
            if (council) ScopeBadge(activity.scope),
            AsideText(activityNo(activity.id)),
          ],
        ),
        KText(
          activity.title,
          header: true,
          style: KitText.title.strong.on(c.glyph),
        ),
        if (activity.description.isNotEmpty)
          KText(
            activity.description,
            style: KitText.body.weak.on(c.glyphSecondary),
          ),
        const KitDivider(),
        FactLine(KitIcons.groups, '담당', activity.department ?? '부서 미정'),
        FactLine(KitIcons.person, '담당자', activity.owner ?? '미정'),
        FactLine(KitIcons.calendarToday, '등록', fullDate(activity.registeredAt)),
        if (activity.inquiryIds.isNotEmpty)
          FactLine(
            KitIcons.link,
            '연결 질의',
            activity.inquiryIds.map(_inquiryText).join(', '),
          ),
      ],
    );
  }
}

class _HistoryCard extends StatelessWidget {
  const _HistoryCard(this.activity, {required this.council});

  final Activity activity;
  final bool council;

  Future<void> _delete(BuildContext context, ActivityHistory item) async {
    final ok = await showConfirm(
      context,
      title: '이력을 삭제할까요?',
      message: '‘${item.title}’ 이력을 추진 이력에서 지워요.',
      confirm: '삭제',
      negative: true,
    );
    if (!ok) return;
    try {
      await deleteHistory(activity.id, item.id);
    } on Exception catch (caught) {
      if (context.mounted) {
        showToast(context, errorMessage(caught, '이력을 삭제하지 못했어요.'));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final history = activity.history;
    // 예정된 이력은 맨 뒤, 날짜가 있는 마지막 이력이 지금 단계다.
    final lastDated = history.lastIndexWhere((item) => item.at != null);
    return KitCard(
      title: '추진 이력',
      spacing: Gap.s400,
      aside: council
          ? KitTextButton(
              '이력 추가',
              icon: KitIcons.add,
              onTap: () =>
                  open(context, '/work/activities/${activity.id}/history/new'),
            )
          : null,
      children: [
        if (history.isEmpty)
          const NoteText('아직 추진 이력이 없어요.')
        else
          Timeline([
            for (final (index, item) in history.indexed)
              TimelineItem(
                date: item.at == null ? '예정' : shortDate(item.at!),
                badge: item.kind,
                title: item.title,
                body: item.body,
                state: item.at == null
                    ? TimelineState.upcoming
                    : index == lastDated
                    ? TimelineState.current
                    : TimelineState.done,
                footer: switch (item.link) {
                  (:final label, :final url) => KitTextButton(
                    label,
                    icon: KitIcons.article,
                    small: true,
                    onTap: () => _openLink(context, url),
                  ),
                  null => null,
                },
                action: council
                    ? KitIconButton(
                        KitIcons.delete,
                        size: 18,
                        label: '${item.title} 이력 삭제',
                        color: context.colors.glyphTertiary,
                        onTap: () => unawaited(_delete(context, item)),
                      )
                    : null,
              ),
          ]),
      ],
    );
  }

  /// 이력의 링크는 앱 안 경로(/surveys/3, /inquiries?id=12)이거나 바깥 주소다.
  void _openLink(BuildContext context, String url) {
    final uri = Uri.tryParse(url);
    if (uri == null) return;
    if (!url.startsWith('/')) {
      unawaited(launchUrl(uri, mode: LaunchMode.externalApplication));
      return;
    }
    final id = uri.queryParameters['id'];
    open(context, basePath(council, id == null ? uri.path : '${uri.path}/$id'));
  }
}

class _PlanCard extends StatelessWidget {
  const _PlanCard(this.activity);

  final Activity activity;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final plan = activity.plan;
    Widget row(String name, Widget child) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: Gap.s100,
      children: [
        Text(name, style: KitText.footnote.strong.on(c.glyphSecondary)),
        child,
      ],
    );
    Widget text(String value) =>
        KText(value, style: KitText.callout.on(c.glyph));

    return KitCard(
      title: '활동 계획서',
      aside: plan == null
          ? null
          : AsideText('작성 ${plan.author} · ${shortDate(plan.writtenAt)}'),
      spacing: Gap.s400,
      children: [
        if (plan == null)
          const NoteText('아직 활동 계획서가 없어요.')
        else ...[
          row('활동명', text(activity.title)),
          row('기간', text(plan.period)),
          row(
            '진행 방법',
            Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: Gap.s200,
              children: [
                for (final (index, step) in plan.steps.indexed)
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      KText(
                        '${index + 1}. ${step.title}',
                        style: KitText.callout.strong.on(c.glyph),
                      ),
                      KText(
                        step.body,
                        style: KitText.callout.weak.on(c.glyphSecondary),
                      ),
                    ],
                  ),
              ],
            ),
          ),
          row('협조·허가', text(plan.cooperation)),
          row(
            '담당 인원',
            text(plan.staff.map((it) => '${it.role} ${it.name}').join('\n')),
          ),
          row('소요 비용', text(plan.cost)),
          row('우려 사항', text(plan.concerns)),
        ],
      ],
    );
  }
}

const _scopeDescription = {
  '전체 공개': '모든 학생이 추진 과정과 결과를 볼 수 있어요',
  '학생회': '학생회 임원만 볼 수 있어요',
};

class _ScopeCard extends StatefulWidget {
  const _ScopeCard(this.activity);

  final Activity activity;

  @override
  State<_ScopeCard> createState() => _ScopeCardState();
}

class _ScopeCardState extends State<_ScopeCard> with ActionState {
  @override
  Widget build(BuildContext context) => KitCard(
    title: '공개 범위',
    aside: const AsideText('담당자만 변경 가능'),
    spacing: Gap.s200,
    children: [
      for (final scope in activityScopes)
        OptionCard(
          title: scope,
          description: _scopeDescription[scope],
          checked: widget.activity.scope == scope,
          onTap: !widget.activity.canChangeScope || busy
              ? null
              : () => unawaited(
                  run(
                    () => setActivityScope(widget.activity.id, scope),
                    fallback: '바꾸지 못했어요.',
                  ),
                ),
        ),
      if (error case final error?) KitBanner(error, tone: BannerTone.negative),
    ],
  );
}
