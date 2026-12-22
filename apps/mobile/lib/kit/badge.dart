import 'package:material_ui/material_ui.dart';

import 'button.dart';
import 'icon.dart';
import 'tokens.dart';

enum BadgeTone { grayscale, accent, negative, info }

/// DIMI UI KIT "Badge"
class KitBadge extends StatelessWidget {
  const KitBadge(
    this.label, {
    super.key,
    this.tone = BadgeTone.grayscale,
    this.small = false,
    this.icon,
  });

  final String label;
  final BadgeTone tone;
  final bool small;
  final String? icon;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final (background, foreground) = switch (tone) {
      BadgeTone.grayscale => (c.translucentTertiary, c.glyphSecondary),
      BadgeTone.accent => (KitColors.accentSoft, c.onAccentSoft),
      BadgeTone.negative => (KitColors.negativeSoft, c.onNegativeSoft),
      BadgeTone.info => (KitColors.infoSoft, c.onInfoSoft),
    };
    return Container(
      padding: EdgeInsets.symmetric(horizontal: small ? 4 : 6, vertical: 2),
      decoration: BoxDecoration(color: background, borderRadius: Corner.xs),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        spacing: small ? 2 : 4,
        children: [
          if (icon case final icon?)
            KitIcon(icon, size: small ? 12 : 16, color: foreground),
          Flexible(
            child: Text(
              label,
              style: (small ? KitText.caption : KitText.footnote).weak.on(
                foreground,
              ),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ],
      ),
    );
  }
}

/// 공개 범위: 전체 공개는 지구, 학생회·학생회만은 자물쇠
class ScopeBadge extends StatelessWidget {
  const ScopeBadge(this.scope, {super.key, this.small = false});

  final String scope;
  final bool small;

  @override
  Widget build(BuildContext context) => KitBadge(
    scope,
    small: small,
    icon: scope == '전체 공개' ? KitIcons.globe : KitIcons.lock,
  );
}

/// DIMI UI KIT "Chip" (Outline). 고르면 진한 바탕이 된다.
class KitChip extends StatelessWidget {
  const KitChip(
    this.label, {
    super.key,
    required this.selected,
    required this.onTap,
    this.trailingIcon,
  });

  final String label;
  final bool selected;
  final VoidCallback? onTap;
  final String? trailingIcon;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final color = selected ? c.glyphInverted : c.glyphSecondary;
    return Opacity(
      opacity: onTap == null ? disabledOpacity : 1,
      child: Pressable(
        onTap: onTap,
        radius: Corner.s,
        selected: selected,
        child: Container(
          height: 36,
          padding: const EdgeInsets.symmetric(horizontal: 12),
          decoration: BoxDecoration(
            color: selected ? c.fillInvertedSecondary : c.background,
            border: Border.all(
              color: selected ? Colors.transparent : c.outline,
            ),
            borderRadius: Corner.s,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            spacing: Gap.s100,
            children: [
              Flexible(
                child: Text(
                  label,
                  style:
                      (selected
                              ? KitText.footnote.strong
                              : KitText.footnote.weak)
                          .on(color),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              if (trailingIcon case final icon?)
                KitIcon(icon, size: 16, color: color),
            ],
          ),
        ),
      ),
    );
  }
}

/// 상태 필터 (전체 · 검토 중 · …)와 뒤에 붙는 선택 칩. 좁으면 다음 줄로 넘어간다.
class FilterChips<T> extends StatelessWidget {
  const FilterChips({
    super.key,
    required this.items,
    required this.value,
    required this.onChanged,
    this.trailing = const [],
  });

  final Map<T, String> items;
  final T value;
  final ValueChanged<T> onChanged;
  final List<Widget> trailing;

  @override
  Widget build(BuildContext context) => Wrap(
    spacing: Gap.s200,
    runSpacing: Gap.s200,
    children: [
      for (final MapEntry(:key, value: label) in items.entries)
        KitChip(label, selected: key == value, onTap: () => onChanged(key)),
      ...trailing,
    ],
  );
}

/// kit Avatar (Person, 아이콘)
class PersonAvatar extends StatelessWidget {
  const PersonAvatar({super.key, this.size = 24});

  final double size;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: c.translucentTertiary,
        border: Border.all(color: c.outline),
      ),
      child: KitIcon(KitIcons.personFill, size: size * 2 / 3, color: c.glyph),
    );
  }
}
