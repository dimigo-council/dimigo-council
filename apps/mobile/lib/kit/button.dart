import 'package:material_ui/material_ui.dart';

import 'icon.dart';
import 'tokens.dart';

/// 누르는 동안 kit Interaction 색을 덮는 영역. 모든 버튼과 목록 줄이 쓴다.
class Pressable extends StatefulWidget {
  const Pressable({
    super.key,
    required this.onTap,
    required this.child,
    this.radius = Corner.m,
    this.label,
    this.selected,
    this.button = true,
  });

  final VoidCallback? onTap;
  final Widget child;
  final BorderRadius radius;

  /// 스크린 리더용 이름 (아이콘만 있는 버튼)
  final String? label;
  final bool? selected;
  final bool button;

  @override
  State<Pressable> createState() => _PressableState();
}

class _PressableState extends State<Pressable> {
  bool _active = false;

  void _set(bool value) {
    if (_active != value) setState(() => _active = value);
  }

  @override
  Widget build(BuildContext context) {
    final enabled = widget.onTap != null;
    return Semantics(
      button: widget.button,
      enabled: enabled,
      selected: widget.selected,
      label: widget.label,
      child: FocusableActionDetector(
        enabled: enabled,
        onShowFocusHighlight: _set,
        actions: {
          ActivateIntent: CallbackAction<ActivateIntent>(
            onInvoke: (_) => widget.onTap?.call(),
          ),
        },
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: widget.onTap,
          onTapDown: enabled ? (_) => _set(true) : null,
          onTapUp: enabled ? (_) => _set(false) : null,
          onTapCancel: enabled ? () => _set(false) : null,
          child: DecoratedBox(
            position: DecorationPosition.foreground,
            decoration: BoxDecoration(
              borderRadius: widget.radius,
              color: _active && enabled ? context.colors.pressed : null,
            ),
            child: widget.child,
          ),
        ),
      ),
    );
  }
}

enum ButtonSize { large, medium, small }

enum ButtonTone { grayscale, accent, negative }

/// DIMI UI KIT "Button". [solid]면 Primary(채움), 아니면 Secondary(반투명)다.
class KitButton extends StatelessWidget {
  const KitButton(
    this.label, {
    super.key,
    required this.onTap,
    this.size = ButtonSize.medium,
    this.tone = ButtonTone.grayscale,
    this.solid = false,
    this.icon,
    this.leading,
    this.expand = false,
  });

  final String label;
  final VoidCallback? onTap;
  final ButtonSize size;
  final ButtonTone tone;
  final bool solid;
  final String? icon;

  /// 아이콘 대신 앞에 놓는 그림 (Google 로고)
  final Widget? leading;
  final bool expand;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final (background, foreground) = switch ((tone, solid)) {
      (ButtonTone.grayscale, false) => (c.translucentSecondary, c.glyph),
      (ButtonTone.grayscale, true) => (c.fillInverted, c.glyphInverted),
      (ButtonTone.accent, false) => (KitColors.accentSoft, c.onAccentSoft),
      (ButtonTone.accent, true) => (
        size == ButtonSize.small ? KitColors.fillAccent : KitColors.accent,
        KitColors.onColor,
      ),
      (ButtonTone.negative, false) => (
        KitColors.negativeSoft,
        c.onNegativeSoft,
      ),
      (ButtonTone.negative, true) => (
        KitColors.fillNegative,
        KitColors.onColor,
      ),
    };
    final (padding, radius, text, gap, iconSize) = switch (size) {
      ButtonSize.large => (
        const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
        Corner.m,
        KitText.body,
        Gap.s200,
        24.0,
      ),
      ButtonSize.medium => (
        const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        Corner.m,
        KitText.callout,
        Gap.s150,
        20.0,
      ),
      ButtonSize.small => (
        const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        Corner.s,
        KitText.footnote,
        Gap.s100,
        16.0,
      ),
    };
    final content = Row(
      mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      spacing: gap,
      children: [
        ?leading,
        if (icon case final icon?)
          KitIcon(icon, size: iconSize, color: foreground),
        Flexible(
          child: Text(
            label,
            style: text.strong.on(foreground),
            textAlign: TextAlign.center,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ),
      ],
    );
    return Opacity(
      opacity: onTap == null ? disabledOpacity : 1,
      child: Pressable(
        onTap: onTap,
        radius: radius,
        child: DecoratedBox(
          decoration: BoxDecoration(color: background, borderRadius: radius),
          child: Padding(padding: padding, child: content),
        ),
      ),
    );
  }
}

/// DIMI UI KIT "TextButton". 손가락으로 누르기 쉽게 글자보다 넓게 눌린다.
class KitTextButton extends StatelessWidget {
  const KitTextButton(
    this.label, {
    super.key,
    required this.onTap,
    this.tone = ButtonTone.grayscale,
    this.small = false,
    this.icon,
    this.trailingIcon,
  });

  final String label;
  final VoidCallback? onTap;
  final ButtonTone tone;
  final bool small;
  final String? icon;
  final String? trailingIcon;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final color = switch (tone) {
      ButtonTone.grayscale => c.glyph,
      ButtonTone.accent => c.onAccentSoft,
      ButtonTone.negative => c.onNegativeSoft,
    };
    final text = small ? KitText.footnote : KitText.callout;
    final iconSize = small ? 14.0 : 18.0;
    return Opacity(
      opacity: onTap == null ? disabledOpacity : 1,
      child: Pressable(
        onTap: onTap,
        radius: Corner.s,
        child: Padding(
          padding: EdgeInsets.symmetric(
            horizontal: 4,
            vertical: small ? 9 : 10,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            spacing: Gap.s100,
            children: [
              if (icon case final icon?)
                KitIcon(icon, size: iconSize, color: color),
              Flexible(child: Text(label, style: text.on(color))),
              if (trailingIcon case final icon?)
                KitIcon(icon, size: iconSize, color: color),
            ],
          ),
        ),
      ),
    );
  }
}

/// 아이콘만 있는 버튼. 누르는 영역은 44다.
class KitIconButton extends StatelessWidget {
  const KitIconButton(
    this.icon, {
    super.key,
    required this.label,
    required this.onTap,
    this.color,
    this.size = 24,
  });

  final String icon;
  final String label;
  final VoidCallback? onTap;
  final Color? color;
  final double size;

  @override
  Widget build(BuildContext context) => Opacity(
    opacity: onTap == null ? disabledOpacity : 1,
    child: Pressable(
      onTap: onTap,
      label: label,
      child: SizedBox.square(
        dimension: 44,
        child: Center(
          child: KitIcon(
            icon,
            size: size,
            color: color ?? context.colors.glyph,
          ),
        ),
      ),
    ),
  );
}
