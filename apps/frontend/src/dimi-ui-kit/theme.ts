import type { CSSObject } from 'styled-components';
import {
  darkColors,
  disabledOpacity,
  fontFamily,
  fontWeight,
  letterSpacing,
  lightColors,
  radius,
  spacing,
  textStyles,
  typeScale,
  type KitTextStyle,
} from './theme.generated';

export type { KitColors, KitTextStyle } from './theme.generated';

export type KitMode = 'light' | 'dark';

/** Builds the styled-components theme for one color mode. */
export function createKitTheme(mode: KitMode) {
  const colors = mode === 'dark' ? darkColors : lightColors;
  return {
    mode,
    colors,
    font: {
      family: fontFamily,
      weight: fontWeight,
      size: typeScale.size,
      lineHeight: typeScale.lineHeight,
      letterSpacing,
    },
    radius,
    spacing,
    /** Opacity of a disabled component. */
    disabledOpacity,
    shadow: {
      floating: `0 8px 24px 0 ${colors.core.shadow}`,
      /** Toast only: the same blur on every side. */
      toast: `0 0 24px 0 ${colors.core.shadow}`,
    },
    /** The 23 kit text styles (`text.bodyStrong`, …) as style objects. */
    text: textStyles,
  };
}

export type KitTheme = ReturnType<typeof createKitTheme>;

/** Interpolation for a kit text style: `${textStyle('bodyStrong')}`. */
export const textStyle =
  (name: KitTextStyle) =>
  ({ theme }: { theme: KitTheme }): CSSObject =>
    theme.text[name];
