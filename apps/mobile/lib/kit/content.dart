import 'package:material_ui/material_ui.dart';

import 'badge.dart';
import 'button.dart';
import 'icon.dart';
import 'text.dart';
import 'tokens.dart';

/// 흰 카드. [title]을 주면 제목 줄을 붙인다.
class KitCard extends StatelessWidget {
  const KitCard({
    super.key,
    this.title,
    this.aside,
    required this.children,
    this.spacing = Gap.s300,
    this.smallTitle = false,
  });

  final String? title;

  /// 제목 줄 오른쪽 (더보기 버튼, "2 / 3 완료")
  final Widget? aside;
  final List<Widget> children;
  final double spacing;
  final bool smallTitle;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Container(
      padding: const EdgeInsets.all(Gap.s500),
      decoration: BoxDecoration(
        color: c.background,
        borderRadius: Corner.xl,
        border: Border.all(color: c.outline),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: spacing,
        children: [
          if (title case final title?)
            Row(
              spacing: Gap.s300,
              children: [
                Expanded(
                  child: KText(
                    title,
                    header: true,
                    style: (smallTitle ? KitText.body : KitText.headline).strong
                        .on(c.glyph),
                  ),
                ),
                ?aside,
              ],
            ),
          ...children,
        ],
      ),
    );
  }
}

/// 카드 제목 줄 오른쪽의 작은 글씨
class AsideText extends StatelessWidget {
  const AsideText(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) =>
      Text(text, style: KitText.footnote.on(context.colors.glyphSecondary));
}

/// 카드 안의 한 줄 안내 (비어 있음 등)
class NoteText extends StatelessWidget {
  const NoteText(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => KText(
    text,
    style: KitText.callout.weak.on(context.colors.glyphSecondary),
  );
}

class KitDivider extends StatelessWidget {
  const KitDivider({super.key});

  @override
  Widget build(BuildContext context) =>
      const ColoredBox(color: KitColors.line, child: SizedBox(height: 1));
}

/// 목록이 비었을 때
class EmptyState extends StatelessWidget {
  const EmptyState(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 48, horizontal: 24),
    child: KText(
      text,
      textAlign: TextAlign.center,
      style: KitText.callout.weak.on(context.colors.glyphSecondary),
    ),
  );
}

enum BannerTone { info, positive, warning, negative }

/// DIMI UI KIT "Banner"
class KitBanner extends StatelessWidget {
  const KitBanner(this.text, {super.key, this.tone = BannerTone.info});

  final String text;
  final BannerTone tone;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final (background, foreground, icon) = switch (tone) {
      BannerTone.info => (KitColors.infoSoft, c.onInfoSoft, KitIcons.info),
      BannerTone.positive => (
        KitColors.positiveSoft,
        c.onPositiveSoft,
        KitIcons.checkCircle,
      ),
      BannerTone.warning => (
        KitColors.warningSoft,
        c.onWarningSoft,
        KitIcons.warning,
      ),
      BannerTone.negative => (
        KitColors.negativeSoft,
        c.onNegativeSoft,
        KitIcons.report,
      ),
    };
    return Semantics(
      liveRegion: true,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        decoration: BoxDecoration(color: background, borderRadius: Corner.m),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: Gap.s300,
          children: [
            KitIcon(icon, size: 20, color: foreground),
            Expanded(child: KText(text, style: KitText.callout.on(c.glyph))),
          ],
        ),
      ),
    );
  }
}

/// kit ProgressBar와 이름, 퍼센트. [value]는 0~1.
class KitProgress extends StatelessWidget {
  const KitProgress({super.key, required this.label, required this.value});

  final String label;
  final double value;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final text = '${(value * 100).round()}%';
    return Semantics(
      label: label,
      value: text,
      child: ExcludeSemantics(
        child: Column(
          spacing: Gap.s200,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    label,
                    style: KitText.footnote.on(c.glyphSecondary),
                  ),
                ),
                Text(text, style: KitText.footnote.strong.on(c.glyph)),
              ],
            ),
            ProgressTrack(value: value),
          ],
        ),
      ),
    );
  }
}

class ProgressTrack extends StatelessWidget {
  const ProgressTrack({super.key, required this.value, this.height = 6});

  final double value;
  final double height;

  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: BorderRadius.circular(height),
    child: ColoredBox(
      color: context.colors.translucentTertiary,
      child: SizedBox(
        height: height,
        width: double.infinity,
        child: FractionallySizedBox(
          alignment: Alignment.centerLeft,
          widthFactor: value.clamp(0, 1).toDouble(),
          child: DecoratedBox(
            decoration: BoxDecoration(
              color: KitColors.accent,
              borderRadius: BorderRadius.circular(height),
            ),
          ),
        ),
      ),
    ),
  );
}

enum TimelineState { done, current, upcoming }

class TimelineItem {
  const TimelineItem({
    required this.date,
    required this.badge,
    required this.title,
    required this.state,
    this.body,
    this.footer,
    this.action,
  });

  final String date;
  final String badge;
  final String title;
  final TimelineState state;
  final String? body;
  final Widget? footer;
  final Widget? action;
}

/// DIMI UI KIT "Timeline": 오래된 기록이 위
class Timeline extends StatelessWidget {
  const Timeline(this.items, {super.key});

  final List<TimelineItem> items;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      for (final (index, item) in items.indexed)
        _TimelineRow(item, last: index == items.length - 1),
    ],
  );
}

class _TimelineRow extends StatelessWidget {
  const _TimelineRow(this.item, {required this.last});

  final TimelineItem item;
  final bool last;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final current = item.state == TimelineState.current;
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: Gap.s400,
        children: [
          SizedBox(
            width: 16,
            child: Column(
              children: [
                const SizedBox(height: 4),
                Container(
                  width: 12,
                  height: 12,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: switch (item.state) {
                      TimelineState.done => KitColors.accent,
                      TimelineState.current => c.background,
                      TimelineState.upcoming => c.translucentPrimary,
                    },
                    border: current
                        ? Border.all(color: KitColors.accent, width: 3)
                        : null,
                  ),
                ),
                if (!last)
                  Expanded(
                    child: ColoredBox(
                      color: item.state == TimelineState.done
                          ? KitColors.accent
                          : c.translucentPrimary,
                      child: const SizedBox(width: 2),
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(bottom: last ? 0 : Gap.s600),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: Gap.s150,
                children: [
                  Wrap(
                    spacing: Gap.s200,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      Text(
                        item.date,
                        style: KitText.footnote.strong.on(
                          current ? c.onAccentSoft : c.glyphSecondary,
                        ),
                      ),
                      KitBadge(
                        item.badge,
                        small: true,
                        tone: current ? BadgeTone.accent : BadgeTone.grayscale,
                      ),
                    ],
                  ),
                  KText(
                    item.title,
                    style: KitText.body.strong.on(
                      item.state == TimelineState.upcoming
                          ? c.glyphSecondary
                          : c.glyph,
                    ),
                  ),
                  if (item.body case final body?)
                    KText(body, style: KitText.callout.on(c.glyphSecondary)),
                  ?item.footer,
                ],
              ),
            ),
          ),
          if (item.action case final action?)
            Align(alignment: Alignment.topRight, child: action),
        ],
      ),
    );
  }
}

/// DIMI UI KIT "Stepper": 처리 단계를 나란히 보여준다. (이름, 날짜, 지났는지)
class KitStepper extends StatelessWidget {
  const KitStepper(this.steps, {super.key});

  final List<({String label, String date, bool done})> steps;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    Widget line(bool visible, bool on) => Expanded(
      child: ColoredBox(
        color: !visible
            ? Colors.transparent
            : on
            ? KitColors.accent
            : c.translucentPrimary,
        child: const SizedBox(height: 2),
      ),
    );
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final (index, step) in steps.indexed)
          Expanded(
            child: MergeSemantics(
              child: Column(
                children: [
                  Row(
                    children: [
                      line(index > 0, step.done),
                      Container(
                        width: 24,
                        height: 24,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          borderRadius: Corner.s,
                          color: step.done
                              ? KitColors.accent
                              : c.translucentPrimary,
                        ),
                        child: step.done
                            ? const KitIcon(
                                KitIcons.check,
                                size: 16,
                                color: KitColors.onColor,
                              )
                            : null,
                      ),
                      line(
                        index < steps.length - 1,
                        index < steps.length - 1 && steps[index + 1].done,
                      ),
                    ],
                  ),
                  const SizedBox(height: Gap.s200),
                  Text(
                    step.label,
                    style: step.done
                        ? KitText.footnote.strong.on(c.glyph)
                        : KitText.footnote.on(c.glyphSecondary),
                  ),
                  Text(step.date, style: KitText.caption.on(c.glyphSecondary)),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

/// 목록의 한 줄. 줄 전체를 누르면 [onTap]이고, [aside]는 따로 눌린다.
class ListRow extends StatelessWidget {
  const ListRow({
    super.key,
    required this.title,
    required this.onTap,
    this.badges = const [],
    this.meta,
    this.aside = const [],
  });

  final String title;
  final VoidCallback onTap;
  final List<Widget> badges;
  final String? meta;
  final List<Widget> aside;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Pressable(
      onTap: onTap,
      radius: BorderRadius.zero,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 14, 12, 14),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: Gap.s150,
                children: [
                  if (badges.isNotEmpty)
                    Wrap(
                      spacing: Gap.s150,
                      runSpacing: Gap.s100,
                      children: badges,
                    ),
                  KText(title, style: KitText.body.strong.on(c.glyph)),
                  if (meta case final meta?)
                    KText(meta, style: KitText.footnote.on(c.glyphSecondary)),
                ],
              ),
            ),
            ...aside,
            KitIcon(
              KitIcons.arrowForwardIos,
              size: 16,
              color: c.glyphQuaternary,
            ),
          ],
        ),
      ),
    );
  }
}

/// [ListRow]들을 담는 카드. 줄 사이에 선을 긋는다.
class ListCard extends StatelessWidget {
  const ListCard({super.key, required this.rows});

  final List<Widget> rows;

  @override
  Widget build(BuildContext context) => Container(
    clipBehavior: Clip.antiAlias,
    decoration: BoxDecoration(
      color: context.colors.background,
      borderRadius: Corner.xl,
      border: Border.all(color: context.colors.outline),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (index, row) in rows.indexed) ...[
          if (index > 0) const KitDivider(),
          row,
        ],
      ],
    ),
  );
}
