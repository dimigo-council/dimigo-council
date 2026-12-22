import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../core/format.dart';
import 'badge.dart';
import 'button.dart';
import 'icon.dart';
import 'sheet.dart';
import 'text.dart';
import 'tokens.dart';

/// 입력 칸: 이름, 입력, 도움말. [error]가 있으면 도움말 대신 빨갛게 보여준다.
class Field extends StatelessWidget {
  const Field({
    super.key,
    required this.label,
    required this.child,
    this.hint,
    this.error,
    this.required = false,
    this.optional = false,
  });

  final String label;
  final Widget child;
  final String? hint;
  final String? error;
  final bool required;
  final bool optional;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final note = error ?? hint;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: Gap.s200,
      children: [
        Text.rich(
          TextSpan(
            text: label,
            children: [
              if (required)
                TextSpan(
                  text: ' *',
                  semanticsLabel: ' 필수',
                  style: TextStyle(color: c.onNegativeSoft),
                ),
              if (optional)
                TextSpan(
                  text: ' (선택)',
                  style: KitText.callout.weak.on(c.glyphSecondary),
                ),
            ],
          ),
          style: KitText.callout.strong.on(c.glyph),
        ),
        child,
        if (note != null)
          Semantics(
            liveRegion: error != null,
            child: KText(
              note,
              style: KitText.footnote.on(
                error != null ? c.onNegativeSoft : c.glyphSecondary,
              ),
            ),
          ),
      ],
    );
  }
}

/// kit TextInput과 TextArea. [lines]가 2 이상이면 여러 줄, [showCount]면 글자 수를 보여준다.
class KitInput extends StatefulWidget {
  const KitInput({
    super.key,
    this.initialValue = '',
    this.controller,
    required this.onChanged,
    this.placeholder,
    this.semanticLabel,
    this.maxLength,
    this.lines = 1,
    this.showCount = false,
    this.error = false,
    this.enabled = true,
    this.autofocus = false,
    this.leadingIcon,
    this.keyboardType,
    this.digitsOnly = false,
    this.autofillHints,
    this.textInputAction,
    this.onSubmitted,
  });

  final String initialValue;
  final TextEditingController? controller;
  final ValueChanged<String> onChanged;
  final String? placeholder;
  final String? semanticLabel;
  final int? maxLength;
  final int lines;
  final bool showCount;
  final bool error;
  final bool enabled;
  final bool autofocus;
  final String? leadingIcon;
  final TextInputType? keyboardType;
  final bool digitsOnly;
  final Iterable<String>? autofillHints;
  final TextInputAction? textInputAction;
  final VoidCallback? onSubmitted;

  @override
  State<KitInput> createState() => _KitInputState();
}

class _KitInputState extends State<KitInput> {
  late final TextEditingController _controller =
      widget.controller ?? TextEditingController(text: widget.initialValue);
  final _focus = FocusNode();

  @override
  void initState() {
    super.initState();
    _focus.addListener(_rebuild);
    if (widget.showCount) _controller.addListener(_rebuild);
  }

  void _rebuild() => setState(() {});

  @override
  void dispose() {
    _controller.removeListener(_rebuild);
    if (widget.controller == null) _controller.dispose();
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final multiline = widget.lines > 1;
    final field = TextField(
      controller: _controller,
      focusNode: _focus,
      enabled: widget.enabled,
      autofocus: widget.autofocus,
      minLines: multiline ? widget.lines : null,
      maxLines: multiline ? widget.lines + 6 : 1,
      maxLength: widget.maxLength,
      keyboardType:
          widget.keyboardType ??
          (multiline ? TextInputType.multiline : TextInputType.text),
      inputFormatters: [
        if (widget.digitsOnly) FilteringTextInputFormatter.digitsOnly,
      ],
      autofillHints: widget.autofillHints,
      textInputAction: widget.textInputAction,
      onSubmitted: widget.onSubmitted == null
          ? null
          : (_) => widget.onSubmitted!(),
      onChanged: widget.onChanged,
      style: KitText.body.weak.on(c.glyph),
      decoration: InputDecoration.collapsed(
        hintText: widget.placeholder,
        hintStyle: KitText.body.weak.on(c.glyphTertiary),
      ).copyWith(counterText: ''),
    );
    return Semantics(
      label: widget.semanticLabel,
      child: Opacity(
        opacity: widget.enabled ? 1 : 0.5,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: widget.enabled ? _focus.requestFocus : null,
          child: Container(
            padding: EdgeInsets.symmetric(
              horizontal: 16,
              vertical: multiline ? 16 : 12,
            ),
            decoration: BoxDecoration(
              color: c.fill,
              borderRadius: multiline ? Corner.l : Corner.m,
              border: Border.all(
                color: widget.error
                    ? KitColors.negative
                    : _focus.hasFocus
                    ? KitColors.accent
                    : c.outline,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: Gap.s200,
              children: [
                if (widget.leadingIcon case final icon?)
                  Row(
                    spacing: Gap.s200,
                    children: [
                      KitIcon(icon, size: 20, color: c.glyphSecondary),
                      Expanded(child: field),
                    ],
                  )
                else
                  field,
                if (widget.showCount)
                  Text(
                    '${_controller.text.characters.length} / ${widget.maxLength}',
                    textAlign: TextAlign.end,
                    style: KitText.footnote.weak.on(c.glyphSecondary),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// 누르면 고르는 창이 열리는 칸 (선택 상자, 날짜)
class _PickerBox extends StatelessWidget {
  const _PickerBox({
    required this.text,
    required this.icon,
    required this.onTap,
    required this.error,
    required this.placeholder,
  });

  final String text;
  final String icon;
  final VoidCallback? onTap;
  final bool error;
  final bool placeholder;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Opacity(
      opacity: onTap == null ? 0.5 : 1,
      child: Pressable(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.fromLTRB(16, 12, 12, 12),
          decoration: BoxDecoration(
            color: c.fill,
            borderRadius: Corner.m,
            border: Border.all(color: error ? KitColors.negative : c.outline),
          ),
          child: Row(
            spacing: Gap.s200,
            children: [
              Expanded(
                child: Text(
                  text,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: KitText.body.weak.on(
                    placeholder ? c.glyphTertiary : c.glyph,
                  ),
                ),
              ),
              KitIcon(icon, size: 20, color: c.glyphSecondary),
            ],
          ),
        ),
      ),
    );
  }
}

/// 선택 상자. 누르면 아래에서 목록이 올라온다.
class SelectBox<T> extends StatelessWidget {
  const SelectBox({
    super.key,
    required this.title,
    required this.items,
    required this.value,
    required this.onChanged,
    this.enabled = true,
  });

  final String title;
  final Map<T, String> items;
  final T value;
  final ValueChanged<T> onChanged;
  final bool enabled;

  @override
  Widget build(BuildContext context) => _PickerBox(
    text: items[value] ?? '',
    placeholder: false,
    error: false,
    icon: KitIcons.keyboardArrowDown,
    onTap: enabled
        ? () async {
            final picked = await showSelectSheet(
              context,
              title: title,
              items: items,
              value: value,
            );
            if (picked case (final next,) when next != value) onChanged(next);
          }
        : null,
  );
}

/// 이름이 붙은 [SelectBox]
class SelectField<T> extends StatelessWidget {
  const SelectField({
    super.key,
    required this.label,
    required this.items,
    required this.value,
    required this.onChanged,
    this.hint,
    this.enabled = true,
  });

  final String label;
  final Map<T, String> items;
  final T value;
  final ValueChanged<T> onChanged;
  final String? hint;
  final bool enabled;

  @override
  Widget build(BuildContext context) => Field(
    label: label,
    hint: hint,
    child: SelectBox(
      title: label,
      items: items,
      value: value,
      onChanged: onChanged,
      enabled: enabled,
    ),
  );
}

/// 칩 모양 선택 상자 (정렬, 부서, 활동 거르기)
class ChipSelect<T> extends StatelessWidget {
  const ChipSelect({
    super.key,
    required this.title,
    required this.items,
    required this.value,
    required this.onChanged,
    this.active = false,
  });

  final String title;
  final Map<T, String> items;
  final T value;
  final ValueChanged<T> onChanged;

  /// 기본값이 아닌 것을 골랐을 때 진하게 보인다.
  final bool active;

  @override
  Widget build(BuildContext context) => KitChip(
    items[value] ?? title,
    selected: active,
    trailingIcon: KitIcons.keyboardArrowDown,
    onTap: () async {
      final picked = await showSelectSheet(
        context,
        title: title,
        items: items,
        value: value,
      );
      if (picked case (final next,) when next != value) onChanged(next);
    },
  );
}

/// 날짜 칸
class DateField extends StatelessWidget {
  const DateField({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
    this.first,
    this.error,
    this.enabled = true,
  });

  final String label;
  final DateTime? value;
  final ValueChanged<DateTime> onChanged;

  /// 고를 수 있는 첫 날
  final DateTime? first;
  final String? error;
  final bool enabled;

  @override
  Widget build(BuildContext context) => Field(
    label: label,
    error: error,
    child: _PickerBox(
      text: value == null ? '날짜를 골라 주세요' : fullDate(value!),
      placeholder: value == null,
      error: error != null,
      icon: KitIcons.calendarToday,
      onTap: enabled
          ? () async {
              final start = dayOf(first ?? DateTime(2020));
              final initial = value ?? DateTime.now();
              final picked = await showDatePicker(
                context: context,
                firstDate: start,
                lastDate: DateTime(DateTime.now().year + 5, 12, 31),
                initialDate: initial.isBefore(start) ? start : initial,
              );
              if (picked != null) onChanged(picked);
            }
          : null,
    ),
  );
}
