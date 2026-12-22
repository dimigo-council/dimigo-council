import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/services.dart';
import '../../kit/kit.dart';
import '../activities/activities_api.dart';
import '../activities/activity_widgets.dart';
import '../members/members_api.dart';
import '../status.dart';
import '../tasks/task_widgets.dart';
import 'inquiries_api.dart';
import 'inquiry_list_page.dart';
import 'inquiry_widgets.dart';

typedef _Data = ({
  Inquiry inquiry,
  List<Activity> activities,
  List<DepartmentRef> departments,
});

/// 질의 상세. 학생회 화면에는 답변·처리와 활동 연결이 붙는다.
class InquiryDetailPage extends StatelessWidget {
  const InquiryDetailPage({super.key, required this.id, required this.council});

  final int id;
  final bool council;

  Future<_Data> _load() async {
    final inquiry = await getInquiry(id);
    if (!council) {
      return (
        inquiry: inquiry,
        activities: const <Activity>[],
        departments: const <DepartmentRef>[],
      );
    }
    final (activities, departments) = await (
      listActivities(),
      listDepartments(),
    ).wait;
    return (inquiry: inquiry, activities: activities, departments: departments);
  }

  @override
  Widget build(BuildContext context) => SubPage(
    title: '질의 #$id',
    body: AsyncView(
      load: _load,
      builder: (context, data) {
        final inquiry = data.inquiry;
        final activity = inquiry.activity;
        final c = context.colors;
        return PageBody(
          children: [
            KitCard(
              spacing: Gap.s400,
              children: [
                Wrap(
                  spacing: Gap.s150,
                  children: [
                    InquiryStatusBadge(inquiry),
                    ScopeBadge(inquiry.scope),
                  ],
                ),
                KText(
                  inquiry.title,
                  header: true,
                  style: KitText.title.strong.on(c.glyph),
                ),
                if (council)
                  Column(
                    spacing: Gap.s150,
                    children: [
                      FactLine(
                        KitIcons.person,
                        '작성자',
                        inquiry.author == null
                            ? '익명 (이름·학년·반 비공개)'
                            : [
                                inquiry.author,
                                ?inquiry.authorClass,
                              ].join(' · '),
                      ),
                      FactLine(
                        KitIcons.calendarToday,
                        '접수일',
                        fullDate(inquiry.submittedAt),
                      ),
                    ],
                  ),
                InquiryThread(inquiry),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    InquiryLike(inquiry, council: council),
                    if (activity != null)
                      Flexible(
                        child: KitTextButton(
                          '연결된 활동 보기',
                          small: true,
                          trailingIcon: KitIcons.arrowForwardIos,
                          onTap: () => open(
                            context,
                            basePath(council, '/activities/${activity.id}'),
                          ),
                        ),
                      ),
                  ],
                ),
              ],
            ),
            if (council) ...[
              _HandleCard(inquiry, data.departments),
              _LinkCard(inquiry, data.activities),
            ],
          ],
        );
      },
    ),
  );
}

/// 학생회 처리: 담당 부서, 답변, 반려하기 · 답변 보내기 · 처리 완료
class _HandleCard extends StatefulWidget {
  const _HandleCard(this.inquiry, this.departments);

  final Inquiry inquiry;
  final List<DepartmentRef> departments;

  @override
  State<_HandleCard> createState() => _HandleCardState();
}

class _HandleCardState extends State<_HandleCard> with ActionState {
  final _answer = TextEditingController();
  late int? _departmentId = _find(
    widget.inquiry.department ?? session.current?.department,
  );

  int? _find(String? name) =>
      widget.departments.where((item) => item.name == name).firstOrNull?.id;

  @override
  void dispose() {
    _answer.dispose();
    super.dispose();
  }

  Future<void> _send(String status) async {
    if (status == '반려' && _answer.text.trim().isEmpty) {
      setState(() => error = '반려 사유를 답변에 적어주세요.');
      return;
    }
    // 처리 완료와 반려는 되돌릴 수 없다.
    if (status != '답변 완료') {
      final reject = status == '반려';
      final ok = await showConfirm(
        context,
        title: reject ? '질의를 반려할까요?' : '처리를 마칠까요?',
        message: reject
            ? '적은 답변이 반려 사유로 전해지고, 되돌릴 수 없어요.'
            : '처리 완료로 바꾸면 되돌릴 수 없어요.',
        confirm: reject ? '반려' : '처리 완료',
        negative: reject,
      );
      if (!ok || !mounted) return;
    }
    final done = await run(
      () => answerInquiry(
        widget.inquiry.id,
        status: status,
        body: _answer.text,
        departmentId: _departmentId,
      ),
      fallback: '처리하지 못했어요.',
    );
    if (!done || !mounted) return;
    setState(_answer.clear);
    showToast(context, status == '답변 완료' ? '답변을 보냈어요.' : '$status로 바꿨어요.');
  }

  @override
  Widget build(BuildContext context) {
    final inquiry = widget.inquiry;
    if (inquiry.status == '처리 완료' || inquiry.status == '반려') {
      return KitCard(
        title: '처리',
        children: [NoteText('${inquiry.status}된 질의라 더 처리할 수 없어요.')],
      );
    }
    final empty = _answer.text.trim().isEmpty;
    return KitCard(
      title: '처리',
      spacing: Gap.s500,
      children: [
        SelectField<int?>(
          label: '담당 부서',
          items: {
            null: '담당 부서 미정',
            for (final item in widget.departments) item.id: item.name,
          },
          value: _departmentId,
          onChanged: (value) => setState(() => _departmentId = value),
        ),
        Field(
          label: '답변',
          child: KitInput(
            controller: _answer,
            semanticLabel: '답변',
            lines: 4,
            maxLength: 1000,
            showCount: true,
            placeholder: '학생에게 보낼 답변을 적어 주세요. 질의한 학생에게만 보여요.',
            onChanged: (_) => setState(() => error = null),
          ),
        ),
        if (error case final error?)
          KitBanner(error, tone: BannerTone.negative),
        Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: Gap.s200,
          children: [
            Row(
              spacing: Gap.s200,
              children: [
                Expanded(
                  child: KitButton(
                    '처리 완료',
                    expand: true,
                    onTap: busy || (empty && inquiry.answer == null)
                        ? null
                        : () => _send('처리 완료'),
                  ),
                ),
                Expanded(
                  child: KitButton(
                    '답변 보내기',
                    tone: ButtonTone.accent,
                    solid: true,
                    expand: true,
                    onTap: busy || empty ? null : () => _send('답변 완료'),
                  ),
                ),
              ],
            ),
            Center(
              child: KitTextButton(
                '반려하기',
                tone: ButtonTone.negative,
                onTap: busy ? null : () => _send('반려'),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

/// 활동 연결: 기존 활동에 연결하거나 활동으로 등록한다.
class _LinkCard extends StatefulWidget {
  const _LinkCard(this.inquiry, this.activities);

  final Inquiry inquiry;
  final List<Activity> activities;

  @override
  State<_LinkCard> createState() => _LinkCardState();
}

class _LinkCardState extends State<_LinkCard> with ActionState {
  Future<void> _link() async {
    final picked = await showSelectSheet<int?>(
      context,
      title: '연결할 활동',
      value: widget.inquiry.activity?.id,
      items: {
        for (final item in widget.activities)
          item.id: '${activityNo(item.id)} ${item.title}',
      },
    );
    if (picked case (final int id,) when id != widget.inquiry.activity?.id) {
      final done = await run(
        () => linkInquiry(id, widget.inquiry.id),
        fallback: '처리하지 못했어요.',
      );
      if (done && mounted) showToast(context, '활동에 연결했어요.');
    }
  }

  @override
  Widget build(BuildContext context) {
    final activity = widget.inquiry.activity;
    return KitCard(
      title: '활동 연결',
      children: [
        NoteText(
          activity == null
              ? '아직 연결된 활동이 없어요.'
              : '${activityNo(activity.id)} ${activity.title}에 연결됐어요.',
        ),
        if (error case final error?)
          KitBanner(error, tone: BannerTone.negative),
        KitButton('기존 활동에 연결', expand: true, onTap: busy ? null : _link),
        KitButton(
          '활동으로 등록',
          tone: ButtonTone.accent,
          expand: true,
          onTap: () => open(
            context,
            '/work/activities/new?inquiry=${widget.inquiry.id}',
          ),
        ),
      ],
    );
  }
}
