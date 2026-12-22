import 'package:material_ui/material_ui.dart';

import 'button.dart';
import 'icon.dart';
import 'text.dart';
import 'tokens.dart';

/// 아래에서 올라오는 창. 선택 상자, 메뉴, 짧은 입력에 쓴다.
Future<T?> showKitSheet<T>(
  BuildContext context, {
  required String title,
  required WidgetBuilder builder,
}) => showModalBottomSheet<T>(
  context: context,
  useRootNavigator: true,
  isScrollControlled: true,
  useSafeArea: true,
  barrierColor: KitColors.dim,
  backgroundColor: context.colors.background,
  shape: const RoundedRectangleBorder(
    borderRadius: BorderRadius.vertical(top: Radius.circular(12)),
  ),
  builder: (context) => Padding(
    padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
    child: SafeArea(
      top: false,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 12, 8, 4),
            child: Row(
              children: [
                Expanded(
                  child: KText(
                    title,
                    header: true,
                    style: KitText.headline.strong.on(context.colors.glyph),
                  ),
                ),
                KitIconButton(
                  KitIcons.close,
                  label: '닫기',
                  onTap: () => Navigator.pop(context),
                ),
              ],
            ),
          ),
          Flexible(child: builder(context)),
        ],
      ),
    ),
  ),
);

/// 하나를 고르는 시트. 닫으면 null, 고르면 `(고른 값,)`을 돌려준다.
Future<(T,)?> showSelectSheet<T>(
  BuildContext context, {
  required String title,
  required Map<T, String> items,
  required T value,
}) => showKitSheet<(T,)>(
  context,
  title: title,
  builder: (context) => ListView(
    shrinkWrap: true,
    padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
    children: [
      for (final MapEntry(:key, value: label) in items.entries)
        Pressable(
          selected: key == value,
          onTap: () => Navigator.pop(context, (key,)),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 14),
            child: Row(
              spacing: Gap.s300,
              children: [
                Expanded(
                  child: KText(
                    label,
                    style: key == value
                        ? KitText.body.strong.on(context.colors.onAccentSoft)
                        : KitText.body.on(context.colors.glyph),
                  ),
                ),
                if (key == value)
                  KitIcon(
                    KitIcons.check,
                    size: 20,
                    color: context.colors.onAccentSoft,
                  ),
              ],
            ),
          ),
        ),
    ],
  ),
);

/// kit Modal. 확인하면 true.
Future<bool> showConfirm(
  BuildContext context, {
  required String title,
  required String message,
  required String confirm,
  String cancel = '취소',
  bool negative = false,
}) async =>
    await showDialog<bool>(
      context: context,
      barrierColor: KitColors.dim,
      builder: (context) => Dialog(
        backgroundColor: context.colors.background,
        surfaceTintColor: Colors.transparent,
        insetPadding: const EdgeInsets.all(16),
        shape: const RoundedRectangleBorder(borderRadius: Corner.xxl),
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              KText(
                title,
                header: true,
                style: KitText.headline.strong.on(context.colors.glyph),
              ),
              const SizedBox(height: Gap.s200),
              KText(
                message,
                style: KitText.body.weak.on(context.colors.glyphSecondary),
              ),
              const SizedBox(height: Gap.s550),
              Row(
                spacing: Gap.s200,
                children: [
                  Expanded(
                    child: KitButton(
                      confirm,
                      size: ButtonSize.large,
                      tone: negative ? ButtonTone.negative : ButtonTone.accent,
                      solid: true,
                      expand: true,
                      onTap: () => Navigator.pop(context, true),
                    ),
                  ),
                  Expanded(
                    child: KitButton(
                      cancel,
                      size: ButtonSize.large,
                      tone: negative ? ButtonTone.grayscale : ButtonTone.accent,
                      expand: true,
                      onTap: () => Navigator.pop(context, false),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    ) ??
    false;

/// 화면 아래에 잠깐 보이는 알림
void showToast(BuildContext context, String message) {
  final c = context.colors;
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        content: KText(message, style: KitText.callout.on(c.glyphInverted)),
        backgroundColor: c.fillInvertedSecondary,
        behavior: SnackBarBehavior.floating,
        elevation: 0,
        shape: const RoundedRectangleBorder(borderRadius: Corner.m),
      ),
    );
}
