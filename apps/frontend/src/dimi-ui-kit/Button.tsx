import type { ButtonHTMLAttributes, ReactNode } from 'react';
import styled, { css, type DefaultTheme } from 'styled-components';
import { Icon, type KitIcon } from './Icon';
import { IconSize } from './IconSize';
import { interactive } from './styles';

type Size = 'small' | 'medium' | 'large';
type Theme = 'grayscale' | 'accent' | 'negative';

const iconSizes: Record<Size, number> = { large: 24, medium: 20, small: 16 };

/* ---------- Button ---------- */

export interface ButtonLook {
  size?: Size;
  theme?: Theme;
  /** Primary = solid fill, Secondary = translucent fill. */
  variant?: 'primary' | 'secondary';
  fullWidth?: boolean;
}

/**
 * The kit Button's look, including its Interaction overlay. Also used to draw links
 * and labels as buttons (see `ButtonLink` in the app).
 */
export const buttonStyles = (
  t: DefaultTheme,
  {
    size = 'medium',
    theme = 'grayscale',
    variant = 'secondary',
    fullWidth = false,
  }: ButtonLook,
) => {
  const c = t.colors;
  const sizes = {
    large: css`
      gap: ${t.spacing[200]};
      padding: ${t.spacing[400]} ${t.spacing[500]};
      border-radius: ${t.radius.m};
      font-size: ${t.font.size.body};
      line-height: ${t.font.lineHeight.body};
      letter-spacing: ${t.font.letterSpacing.body};
    `,
    medium: css`
      gap: ${t.spacing[150]};
      padding: ${t.spacing[300]} ${t.spacing[400]};
      border-radius: ${t.radius.m};
      font-size: ${t.font.size.callout};
      line-height: ${t.font.lineHeight.callout};
      letter-spacing: ${t.font.letterSpacing.callout};
    `,
    small: css`
      gap: ${t.spacing[100]};
      padding: ${t.spacing[150]} ${t.spacing[300]};
      border-radius: ${t.radius.s};
      font-size: ${t.font.size.footnote};
      line-height: ${t.font.lineHeight.footnote};
      letter-spacing: ${t.font.letterSpacing.footnote};
    `,
  };
  const fills = {
    grayscale: {
      secondary: [c.components.translucent.secondary, c.core.glyph.primary],
      primary: [
        c.components.fill.inverted.primary,
        c.core.glyph.inverted.primary,
      ],
    },
    accent: {
      secondary: [
        c.core.status.translucent.accent,
        c.core.onTranslucent.accent,
      ],
      // Small text needs the deeper Components/Fill/Accent for contrast.
      primary: [
        size === 'small' ? c.components.fill.accent : c.core.status.accent,
        c.core.onColor.primary,
      ],
    },
    negative: {
      secondary: [
        c.core.status.translucent.negative,
        c.core.onTranslucent.negative,
      ],
      primary: [c.components.fill.negative, c.core.onColor.primary],
    },
  };
  const [background, color] = fills[theme][variant];
  return css`
    ${interactive(t, {
      inverted: theme === 'grayscale' && variant === 'primary',
    })}
    display: ${fullWidth ? 'flex' : 'inline-flex'};
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    border: 0;
    margin: 0;
    font-family: ${t.font.family};
    font-weight: ${t.font.weight.strong};
    white-space: nowrap;
    text-decoration: none;
    appearance: none;
    ${sizes[size]}
    ${fullWidth && 'width: 100%;'}
    background: ${background};
    color: ${color};

    &:disabled,
    &[aria-disabled='true'] {
      opacity: ${t.disabledOpacity};
    }
  `;
};

interface ButtonStyleProps {
  $size: Size;
  $theme: Theme;
  $variant: 'primary' | 'secondary';
  $fullWidth?: boolean;
}

/** The Button's <button>. Use it as a selector (`${ButtonRoot}`) to place buttons. */
export const ButtonRoot = styled.button<ButtonStyleProps>`
  ${({ theme: t, $size, $theme, $variant, $fullWidth }) =>
    buttonStyles(t, {
      size: $size,
      theme: $theme,
      variant: $variant,
      fullWidth: $fullWidth,
    })}
`;

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonLook {
  leadingIcon?: KitIcon;
  trailingIcon?: KitIcon;
  children?: ReactNode;
}

/** DIMI UI KIT "Button". */
export function Button({
  size = 'medium',
  theme = 'grayscale',
  variant = 'secondary',
  leadingIcon,
  trailingIcon,
  fullWidth,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <ButtonRoot
      type={type}
      $size={size}
      $theme={theme}
      $variant={variant}
      $fullWidth={fullWidth}
      {...rest}
    >
      <IconSize value={iconSizes[size]}>
        {leadingIcon && <Icon icon={leadingIcon} />}
        {children}
        {trailingIcon && <Icon icon={trailingIcon} />}
      </IconSize>
    </ButtonRoot>
  );
}

/* ---------- TextButton ---------- */

export interface TextButtonLook {
  size?: Size;
  theme?: Theme;
}

/** The kit TextButton's look, including its Interaction overlay. */
export const textButtonStyles = (
  t: DefaultTheme,
  { size = 'medium', theme = 'grayscale' }: TextButtonLook,
) => {
  const sizes = {
    large: [
      t.spacing[200],
      t.font.size.body,
      t.font.lineHeight.body,
      t.font.letterSpacing.body,
    ],
    medium: [
      t.spacing[150],
      t.font.size.callout,
      t.font.lineHeight.callout,
      t.font.letterSpacing.callout,
    ],
    small: [
      t.spacing[100],
      t.font.size.footnote,
      t.font.lineHeight.footnote,
      t.font.letterSpacing.footnote,
    ],
  };
  const [gap, fontSize, lineHeight, letterSpacing] = sizes[size];
  const colors = {
    grayscale: t.colors.core.glyph.primary,
    accent: t.colors.core.glyph.accent,
    negative: t.colors.core.glyph.negative,
  };
  return css`
    /* The overlay reaches 4px past the label, as in the kit. */
    ${interactive(t, { inset: '-4px', radius: 's' })}
    display: inline-flex;
    align-items: center;
    border: 0;
    margin: 0;
    padding: 0;
    background: none;
    font-family: ${t.font.family};
    white-space: nowrap;
    text-decoration: none;
    appearance: none;
    gap: ${gap};
    font-size: ${fontSize};
    line-height: ${lineHeight};
    letter-spacing: ${letterSpacing};
    font-weight: ${t.font.weight.regular};
    color: ${colors[theme]};

    &:disabled,
    &[aria-disabled='true'] {
      opacity: ${t.disabledOpacity};
    }
  `;
};

const TextButtonRoot = styled.button<{
  $size: Size;
  $theme: Theme;
}>`
  ${({ theme: t, $size, $theme }) =>
    textButtonStyles(t, { size: $size, theme: $theme })}
`;

export interface TextButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, TextButtonLook {
  leadingIcon?: KitIcon;
  trailingIcon?: KitIcon;
  children?: ReactNode;
}

/** DIMI UI KIT "TextButton". */
export function TextButton({
  size = 'medium',
  theme = 'grayscale',
  leadingIcon,
  trailingIcon,
  type = 'button',
  children,
  ...rest
}: TextButtonProps) {
  return (
    <TextButtonRoot type={type} $size={size} $theme={theme} {...rest}>
      <IconSize value={iconSizes[size]}>
        {leadingIcon && <Icon icon={leadingIcon} />}
        {children}
        {trailingIcon && <Icon icon={trailingIcon} />}
      </IconSize>
    </TextButtonRoot>
  );
}

/* ---------- IconButton ---------- */

type IconButtonTheme = 'outline' | 'grayscale' | 'accent' | 'info' | 'plain';

const IconButtonDot = styled.span`
  position: absolute;
  border-radius: ${({ theme }) => theme.radius.circle};
  background: ${({ theme }) => theme.colors.components.fill.negative};
`;

const IconButtonCount = styled.span`
  ${({ theme: t }) => css`
    ${t.text.captionStrong}
    position: absolute;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-width: 16px;
    height: 16px;
    padding: 0 ${t.spacing[100]};
    border-radius: ${t.radius.circle};
    background: ${t.colors.components.fill.negative};
    color: ${t.colors.core.onColor.primary};
  `}
`;

const IconButtonRoot = styled.button<{
  $size: 'medium' | 'large';
  $theme: IconButtonTheme;
}>`
  ${({ theme: t, $size, $theme }) => {
    const c = t.colors;
    const large = $size === 'large';
    const plain = $theme === 'plain';
    const fills: Record<IconButtonTheme, ReturnType<typeof css>> = {
      outline: css`
        background: ${c.components.fill.primary};
        box-shadow: inset 0 0 0 1px ${c.core.outline};
      `,
      grayscale: css`
        background: ${c.components.translucent.primary};
      `,
      accent: css`
        background: ${c.core.status.accent};
        color: ${c.core.onColor.primary};
      `,
      info: css`
        background: ${c.components.fill.info};
        color: ${c.core.onColor.primary};
      `,
      plain: css``,
    };
    return css`
      ${interactive(t, {
        inset: plain && !large ? '0' : '-2px',
        radius: plain ? 's' : 'm',
      })}
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: none;
      box-sizing: border-box;
      border: 0;
      margin: 0;
      padding: ${
        plain
          ? large
            ? 0
            : t.spacing[50]
          : large
            ? t.spacing[150]
            : t.spacing[100]
      };
      border-radius: ${t.radius.s};
      background: none;
      color: ${c.core.glyph.primary};
      appearance: none;
      ${fills[$theme]}

      &:disabled,
      &[aria-disabled='true'] {
        opacity: ${t.disabledOpacity};
      }
      ${IconButtonDot} {
        top: ${large ? '1px' : '2px'};
        left: ${large ? '17px' : '16px'};
        width: 6px;
        height: 6px;
      }
      ${IconButtonCount} {
        top: ${large ? '-5px' : '-3px'};
        left: ${large ? '13px' : '12px'};
      }
    `;
  }}
`;

export interface IconButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'children'
> {
  icon: KitIcon;
  /** Required: icon-only buttons need an accessible name. */
  label: string;
  size?: 'medium' | 'large';
  /** Plain is the bare icon; the others are filled squares. */
  theme?: IconButtonTheme;
  /**
   * Plain only: `'dot'` marks something new, a number shows how many
   * (9+, 49+ and 99+ past those; nothing at 0).
   */
  badge?: 'dot' | number;
}

const badgeCount = (count: number) => {
  const limit = [99, 49, 9].find((step) => count > step);
  return limit === undefined ? String(count) : `${limit}+`;
};

/** DIMI UI KIT "IconButton". */
export function IconButton({
  icon,
  label,
  size = 'large',
  theme = 'grayscale',
  badge,
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <IconButtonRoot
      type={type}
      aria-label={label}
      $size={size}
      $theme={theme}
      {...rest}
    >
      <Icon icon={icon} size={size === 'large' ? 24 : 20} />
      {theme === 'plain' && badge === 'dot' && <IconButtonDot aria-hidden />}
      {theme === 'plain' && typeof badge === 'number' && badge > 0 && (
        <IconButtonCount aria-hidden>{badgeCount(badge)}</IconButtonCount>
      )}
    </IconButtonRoot>
  );
}
