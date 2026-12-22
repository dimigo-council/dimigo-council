import 'package:material_ui/material_ui.dart';

/// DIMI UI KIT 색 (Figma 변수, 웹의 theme.generated.ts와 같은 값)
@immutable
class KitColors extends ThemeExtension<KitColors> {
  const KitColors({
    required this.glyph,
    required this.glyphSecondary,
    required this.glyphTertiary,
    required this.glyphQuaternary,
    required this.glyphInverted,
    required this.onAccentSoft,
    required this.onNegativeSoft,
    required this.onWarningSoft,
    required this.onPositiveSoft,
    required this.onInfoSoft,
    required this.outline,
    required this.background,
    required this.backgroundSecondary,
    required this.fill,
    required this.fillInverted,
    required this.fillInvertedSecondary,
    required this.translucentPrimary,
    required this.translucentSecondary,
    required this.translucentTertiary,
    required this.segment,
    required this.pressed,
  });

  /* 밝은 화면과 어두운 화면이 같은 색 */
  static const accent = Color(0xFFE83C77);
  static const positive = Color(0xFF1EBD45);
  static const negative = Color(0xFFE43535);
  static const info = Color(0xFF0597FF);
  static const fillAccent = Color(0xFFC60363);
  static const fillNegative = Color(0xFFC72E2E);
  static const accentSoft = Color(0x33E83C77);
  static const negativeSoft = Color(0x33E43535);
  static const warningSoft = Color(0x33FFD105);
  static const positiveSoft = Color(0x331EBD45);
  static const infoSoft = Color(0x330597FF);
  static const onColor = Color(0xFFFFFFFF);
  static const line = Color(0x52787A9C);
  static const dim = Color(0x66000000);

  static const light = KitColors(
    glyph: Color(0xFF20202E),
    glyphSecondary: Color(0xB320202E),
    glyphTertiary: Color(0x8020202E),
    glyphQuaternary: Color(0x4D20202E),
    glyphInverted: Color(0xFFF4F4F5),
    onAccentSoft: Color(0xFFB20359),
    onNegativeSoft: Color(0xFF9D1515),
    onWarningSoft: Color(0xFF9A5505),
    onPositiveSoft: Color(0xFF04701F),
    onInfoSoft: Color(0xFF0451D6),
    outline: Color(0x1F787A9C),
    background: Color(0xFFFFFFFF),
    backgroundSecondary: Color(0xFFF6F6FA),
    fill: Color(0xFFF4F4F5),
    fillInverted: Color(0xFF20202E),
    fillInvertedSecondary: Color(0xFF333347),
    translucentPrimary: Color(0x3D4A4A64),
    translucentSecondary: Color(0x294A4A64),
    translucentTertiary: Color(0x1F4A4A64),
    segment: Color(0xF5FFFFFF),
    pressed: Color(0x2920202E),
  );

  static const dark = KitColors(
    glyph: Color(0xFFF4F4F5),
    glyphSecondary: Color(0xB3F4F4F5),
    glyphTertiary: Color(0x80F4F4F5),
    glyphQuaternary: Color(0x4DF4F4F5),
    glyphInverted: Color(0xFF20202E),
    onAccentSoft: Color(0xFFFE74BF),
    onNegativeSoft: Color(0xFFF77C7C),
    onWarningSoft: Color(0xFFFFD105),
    onPositiveSoft: Color(0xFF1EBD45),
    onInfoSoft: Color(0xFF40AFFF),
    outline: Color(0x3D787A9C),
    background: Color(0xFF12131D),
    backgroundSecondary: Color(0xFF20202E),
    fill: Color(0xFF20202E),
    fillInverted: Color(0xFFF4F4F5),
    fillInvertedSecondary: Color(0xFFE4E4E7),
    translucentPrimary: Color(0x47787A9C),
    translucentSecondary: Color(0x38787A9C),
    translucentTertiary: Color(0x29787A9C),
    segment: Color(0x1FFFFFFF),
    pressed: Color(0x29F4F4F5),
  );

  final Color glyph;
  final Color glyphSecondary;
  final Color glyphTertiary;
  final Color glyphQuaternary;
  final Color glyphInverted;
  final Color onAccentSoft;
  final Color onNegativeSoft;
  final Color onWarningSoft;
  final Color onPositiveSoft;
  final Color onInfoSoft;
  final Color outline;
  final Color background;
  final Color backgroundSecondary;
  final Color fill;
  final Color fillInverted;
  final Color fillInvertedSecondary;
  final Color translucentPrimary;
  final Color translucentSecondary;
  final Color translucentTertiary;
  final Color segment;
  final Color pressed;

  @override
  KitColors copyWith() => this;

  @override
  KitColors lerp(KitColors? other, double t) =>
      t < 0.5 ? this : (other ?? this);
}

extension KitContext on BuildContext {
  KitColors get colors => Theme.of(this).extension<KitColors>()!;
}

/// kit Spacing
abstract final class Gap {
  static const s50 = 2.0;
  static const s100 = 4.0;
  static const s150 = 6.0;
  static const s200 = 8.0;
  static const s300 = 12.0;
  static const s400 = 16.0;
  static const s500 = 20.0;
  static const s550 = 24.0;
  static const s600 = 28.0;
  static const s700 = 32.0;
  static const s800 = 40.0;
}

/// kit Radius
abstract final class Corner {
  static const xs = BorderRadius.all(Radius.circular(2));
  static const s = BorderRadius.all(Radius.circular(4));
  static const m = BorderRadius.all(Radius.circular(6));
  static const l = BorderRadius.all(Radius.circular(8));
  static const xl = BorderRadius.all(Radius.circular(10));
  static const xxl = BorderRadius.all(Radius.circular(12));
}

const disabledOpacity = 0.3;

/// kit 글자 모양. 굵기는 [KitTextStyle.strong] 등으로 고른다 (기본 Regular 500).
abstract final class KitText {
  static const title = TextStyle(
    fontSize: 24,
    height: 34 / 24,
    letterSpacing: 24 * -0.02,
    fontWeight: FontWeight.w500,
  );
  static const headline = TextStyle(
    fontSize: 20,
    height: 28 / 20,
    letterSpacing: 20 * -0.02,
    fontWeight: FontWeight.w500,
  );
  static const body = TextStyle(
    fontSize: 16,
    height: 24 / 16,
    letterSpacing: 16 * -0.02,
    fontWeight: FontWeight.w500,
  );
  static const callout = TextStyle(
    fontSize: 14,
    height: 20 / 14,
    letterSpacing: 14 * -0.01,
    fontWeight: FontWeight.w500,
  );
  static const footnote = TextStyle(
    fontSize: 12,
    height: 18 / 12,
    letterSpacing: 0,
    fontWeight: FontWeight.w500,
  );
  static const caption = TextStyle(
    fontSize: 11,
    height: 16 / 11,
    letterSpacing: 0,
    fontWeight: FontWeight.w500,
  );
  static const paragraph = TextStyle(
    fontSize: 14,
    height: 24 / 14,
    letterSpacing: 14 * -0.03,
    fontWeight: FontWeight.w400,
  );
}

extension KitTextStyle on TextStyle {
  TextStyle get strong => copyWith(fontWeight: FontWeight.w700);
  TextStyle get weak => copyWith(fontWeight: FontWeight.w400);
  TextStyle on(Color color) => copyWith(color: color);
}

ThemeData kitTheme(Brightness brightness) {
  final c = brightness == Brightness.light ? KitColors.light : KitColors.dark;
  final scheme = ColorScheme.fromSeed(
    seedColor: KitColors.accent,
    brightness: brightness,
    primary: KitColors.accent,
    onPrimary: KitColors.onColor,
    surface: c.background,
    onSurface: c.glyph,
    onSurfaceVariant: c.glyphSecondary,
    error: KitColors.fillNegative,
  );
  return ThemeData(
    colorScheme: scheme,
    fontFamily: 'Pretendard',
    scaffoldBackgroundColor: c.backgroundSecondary,
    splashFactory: NoSplash.splashFactory,
    highlightColor: Colors.transparent,
    textSelectionTheme: const TextSelectionThemeData(
      cursorColor: KitColors.accent,
      selectionColor: KitColors.accentSoft,
      selectionHandleColor: KitColors.accent,
    ),
    datePickerTheme: DatePickerThemeData(
      backgroundColor: c.background,
      surfaceTintColor: Colors.transparent,
      shape: const RoundedRectangleBorder(borderRadius: Corner.xxl),
    ),
    extensions: [c],
  );
}
