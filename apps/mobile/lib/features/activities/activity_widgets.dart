import 'dart:async';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../kit/kit.dart';
import '../status.dart';
import 'activities_api.dart';

/// 활동 한 줄: 상태 · 공개 범위, 제목, 담당 부서와 등록일.
/// 웹 목록의 하트는 서버에 저장되지 않아 앱에는 두지 않는다.
class ActivityRow extends StatelessWidget {
  const ActivityRow(this.activity, {super.key, this.note, required this.onTap});

  final Activity activity;

  /// 부서 뒤에 붙는 연계 정보 (질의 #128에서 시작 등)
  final String? note;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => ListRow(
    title: activity.title,
    badges: [
      KitBadge(activity.status, tone: activityTone(activity.status)),
      ScopeBadge(activity.scope),
    ],
    meta: [
      activity.department ?? '담당 부서 미정',
      ?note,
      shortDate(activity.registeredAt),
    ].join(' · '),
    onTap: onTap,
  );
}

const _all = '전체';

/// 홈·랜딩의 "활동 추진 현황": 상태별로 거른 최근 활동 5개. 보류 상태의 활동은 보여주지 않는다.
class ActivityStatusSection extends StatefulWidget {
  const ActivityStatusSection({
    super.key,
    required this.activities,
    this.title = '활동 추진 현황',
    this.moreLabel = '더보기',
    required this.onMore,
    required this.onOpen,
  });

  final List<Activity> activities;
  final String title;
  final String moreLabel;
  final VoidCallback onMore;
  final void Function(Activity activity) onOpen;

  @override
  State<ActivityStatusSection> createState() => _ActivityStatusSectionState();
}

class _ActivityStatusSectionState extends State<ActivityStatusSection> {
  String _filter = _all;

  @override
  Widget build(BuildContext context) {
    final shown = widget.activities
        .where((item) => item.status != '보류')
        .where((item) => _filter == _all || item.status == _filter)
        .take(5)
        .toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: Gap.s300,
      children: [
        SectionHeading(
          widget.title,
          moreLabel: widget.moreLabel,
          onMore: widget.onMore,
        ),
        FilterChips(
          items: const {_all: _all, '검토 중': '검토 중', '추진 중': '추진 중', '완료': '완료'},
          value: _filter,
          onChanged: (value) => setState(() => _filter = value),
        ),
        ListCard(
          rows: shown.isEmpty
              ? const [EmptyState('이 상태의 활동이 없어요.')]
              : [
                  for (final activity in shown)
                    ActivityRow(activity, onTap: () => widget.onOpen(activity)),
                ],
        ),
      ],
    );
  }
}

/// 카드 밖 구역 제목과 "더보기"
class SectionHeading extends StatelessWidget {
  const SectionHeading(this.title, {super.key, this.moreLabel, this.onMore});

  final String title;
  final String? moreLabel;
  final VoidCallback? onMore;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: KText(
          title,
          header: true,
          style: KitText.headline.strong.on(context.colors.glyph),
        ),
      ),
      if (moreLabel case final label?)
        KitTextButton(
          label,
          trailingIcon: KitIcons.arrowForwardIos,
          small: true,
          onTap: onMore,
        ),
    ],
  );
}

/// 화면을 쌓아 연다.
void open(BuildContext context, String path) => unawaited(context.push(path));
