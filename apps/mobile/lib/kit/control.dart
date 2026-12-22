import 'package:material_ui/material_ui.dart';

import 'button.dart';
import 'icon.dart';
import 'text.dart';
import 'tokens.dart';

/// kit Control Type=CheckFill 모양
class CheckMark extends StatelessWidget {
  const CheckMark({super.key, required this.checked, this.invalid = false});

  final bool checked;
  final bool invalid;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Container(
      width: 24,
      height: 24,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: checked ? KitColors.accent : c.background,
        borderRadius: Corner.s,
        border: checked
            ? null
            : Border.all(
                color: invalid ? KitColors.negative : c.translucentPrimary,
                width: 1.5,
              ),
      ),
      child: checked
          ? const KitIcon(KitIcons.check, size: 20, color: KitColors.onColor)
          : null,
    );
  }
}

/// kit Control Type=Radio 모양
class RadioMark extends StatelessWidget {
  const RadioMark({super.key, required this.checked});

  final bool checked;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Container(
      width: 24,
      height: 24,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: checked ? KitColors.accent : c.background,
        border: checked
            ? null
            : Border.all(color: c.translucentPrimary, width: 1.5),
      ),
      child: checked
          ? const DecoratedBox(
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: KitColors.onColor,
              ),
              child: SizedBox.square(dimension: 10),
            )
          : null,
    );
  }
}

/// 체크박스 한 줄: 네모와 글자를 함께 누른다.
class CheckRow extends StatelessWidget {
  const CheckRow({
    super.key,
    required this.label,
    required this.checked,
    required this.onChanged,
    this.invalid = false,
    this.done = false,
  });

  final String label;
  final bool checked;
  final ValueChanged<bool>? onChanged;
  final bool invalid;

  /// 끝난 일처럼 흐리게 줄을 긋는다 (나의 업무)
  final bool done;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return MergeSemantics(
      child: Semantics(
        checked: checked,
        child: Pressable(
          button: false,
          radius: Corner.s,
          onTap: onChanged == null ? null : () => onChanged!(!checked),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 10),
            child: Row(
              spacing: Gap.s300,
              children: [
                CheckMark(checked: checked, invalid: invalid),
                Expanded(
                  child: KText(
                    label,
                    style: KitText.callout
                        .on(done ? c.glyphSecondary : c.glyph)
                        .copyWith(
                          decoration: done ? TextDecoration.lineThrough : null,
                        ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// kit ChoiceItem: 큰 선택지. 고르면 Accent 테두리 2와 굵은 글자가 된다.
class OptionCard extends StatelessWidget {
  const OptionCard({
    super.key,
    required this.title,
    this.description,
    required this.checked,
    required this.onTap,
    this.multiple = false,
  });

  final String title;
  final String? description;
  final bool checked;
  final VoidCallback? onTap;

  /// true면 체크박스, 아니면 라디오
  final bool multiple;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Opacity(
      opacity: onTap == null && !checked ? disabledOpacity : 1,
      child: MergeSemantics(
        child: Semantics(
          checked: checked,
          inMutuallyExclusiveGroup: !multiple,
          child: Pressable(
            button: false,
            onTap: onTap,
            child: Container(
              // 테두리 굵기가 바뀌어도 글자가 움직이지 않게 안쪽 여백에서 뺀다.
              padding: checked
                  ? const EdgeInsets.symmetric(horizontal: 14, vertical: 12)
                  : const EdgeInsets.symmetric(horizontal: 15, vertical: 13),
              decoration: BoxDecoration(
                color: c.fill,
                borderRadius: Corner.m,
                border: Border.all(
                  color: checked ? KitColors.accent : c.outline,
                  width: checked ? 2 : 1,
                ),
              ),
              child: Row(
                spacing: Gap.s300,
                children: [
                  if (multiple)
                    CheckMark(checked: checked)
                  else
                    RadioMark(checked: checked),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      spacing: Gap.s50,
                      children: [
                        KText(
                          title,
                          style: checked
                              ? KitText.body.strong.on(c.glyph)
                              : KitText.body.on(c.glyphSecondary),
                        ),
                        if (description case final description?)
                          KText(
                            description,
                            style: KitText.footnote.on(c.glyphSecondary),
                          ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// kit SegmentedControl
class Segmented<T> extends StatelessWidget {
  const Segmented({
    super.key,
    required this.items,
    required this.value,
    required this.onChanged,
  });

  final Map<T, String> items;
  final T value;
  final ValueChanged<T> onChanged;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: c.translucentSecondary,
        borderRadius: Corner.m,
      ),
      child: Row(
        children: [
          for (final MapEntry(:key, value: label) in items.entries)
            Expanded(
              child: Pressable(
                radius: Corner.s,
                selected: key == value,
                onTap: () => onChanged(key),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 150),
                  height: 40,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    borderRadius: Corner.s,
                    color: key == value ? c.segment : c.segment.withAlpha(0),
                  ),
                  child: Text(
                    label,
                    style: key == value
                        ? KitText.callout.strong.on(c.glyph)
                        : KitText.callout.on(c.glyphSecondary),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// kit Control Type=Toggle (48×24)
class KitSwitch extends StatelessWidget {
  const KitSwitch({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
  });

  final String label;
  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) => Semantics(
    toggled: value,
    label: label,
    child: Pressable(
      button: false,
      radius: Corner.s,
      onTap: () => onChanged(!value),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 10),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 150),
          width: 48,
          height: 24,
          padding: const EdgeInsets.all(3),
          alignment: value ? Alignment.centerRight : Alignment.centerLeft,
          decoration: BoxDecoration(
            color: value ? KitColors.accent : context.colors.translucentPrimary,
            borderRadius: Corner.s,
          ),
          child: const DecoratedBox(
            decoration: BoxDecoration(
              color: KitColors.onColor,
              borderRadius: Corner.xs,
            ),
            child: SizedBox.square(dimension: 18),
          ),
        ),
      ),
    ),
  );
}

/// 공감: 하트와 수. [onTap]이 없으면 수만 보여준다 (학생회 화면).
class LikeButton extends StatelessWidget {
  const LikeButton({
    super.key,
    required this.count,
    required this.liked,
    required this.subject,
    this.onTap,
  });

  final int count;
  final bool liked;
  final String subject;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final content = Padding(
      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 10),
      child: ExcludeSemantics(
        child: Row(
          mainAxisSize: MainAxisSize.min,
          spacing: Gap.s50,
          children: [
            KitIcon(
              liked ? KitIcons.heartFill : KitIcons.heart,
              color: liked ? KitColors.accent : c.glyph,
            ),
            Text('$count', style: KitText.footnote.on(c.glyphSecondary)),
          ],
        ),
      ),
    );
    final label = '$subject 공감 $count개';
    return onTap == null
        ? Semantics(label: label, child: content)
        : Pressable(
            onTap: onTap,
            label: label,
            selected: liked,
            radius: Corner.s,
            child: content,
          );
  }
}
