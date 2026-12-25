import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import styled, { css, type DefaultTheme } from 'styled-components';
import { Icon, type KitIcon } from './Icon';
import { IconSize } from './IconSize';
import { iconPersonFill, iconSchoolFill } from './icons.generated';
import { interactive } from './styles';

/* ---------- Avatar ---------- */

type AvatarSize = 'small' | 'medium' | 'large';

const avatarDimensions: Record<AvatarSize, [box: number, icon: number]> = {
  small: [24, 16],
  medium: [36, 24],
  large: [48, 32],
};

/** The Avatar's <span>. Use it as a selector (`${AvatarRoot}`). */
export const AvatarRoot = styled.span<{
  $type: 'person' | 'classroom';
  $size: AvatarSize;
}>`
  ${({ theme: t, $type, $size }) => {
    const box = `${avatarDimensions[$size][0]}px`;
    const classroomRadius = {
      small: t.radius.s,
      medium: t.radius.m,
      large: t.radius.l,
    };
    return css`
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: none;
      overflow: hidden;
      box-sizing: border-box;
      background: ${t.colors.components.fill.secondary};
      box-shadow: inset 0 0 0 1px ${t.colors.core.outline};
      color: ${t.colors.core.glyph.primary};
      width: ${box};
      height: ${box};
      border-radius: ${
        $type === 'person' ? t.radius.circle : classroomRadius[$size]
      };

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    `;
  }}
`;

export interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
  /** Person is round; Classroom is a rounded square. */
  type?: 'person' | 'classroom';
  size?: AvatarSize;
  /** Kit Fill=Image. Without it the kit's Fill=Icon placeholder is shown. */
  src?: string;
  alt?: string;
}

/** DIMI UI KIT "Avatar". */
export function Avatar({
  type = 'person',
  size = 'medium',
  src,
  alt = '',
  ...rest
}: AvatarProps) {
  return (
    <AvatarRoot $type={type} $size={size} {...rest}>
      {src ? (
        <img src={src} alt={alt} />
      ) : (
        <Icon
          icon={type === 'person' ? iconPersonFill : iconSchoolFill}
          size={avatarDimensions[size][1]}
        />
      )}
    </AvatarRoot>
  );
}

/* ---------- Divider ---------- */

const dividerHeights = { xsmall: 1, small: 2, medium: 4, large: 8 };

const DividerRoot = styled.hr<{ $size: keyof typeof dividerHeights }>`
  flex: none;
  width: 100%;
  height: ${({ $size }) => dividerHeights[$size]}px;
  margin: 0;
  border: 0;
  background: ${({ theme }) => theme.colors.core.line};
`;

export interface DividerProps extends HTMLAttributes<HTMLHRElement> {
  size?: keyof typeof dividerHeights;
}

/** DIMI UI KIT "Divider": 1, 2, 4 or 8px of Core/Line. */
export function Divider({ size = 'xsmall', ...rest }: DividerProps) {
  return <DividerRoot $size={size} {...rest} />;
}

/* ---------- Option ---------- */

/** Selected look shared by the cards you pick from (Option, ChoiceItem). */
export const pickedCardStyles = (t: DefaultTheme) => css`
  box-shadow: inset 0 0 0 2px ${t.colors.core.status.accent};
  color: ${t.colors.core.glyph.primary};
  font-weight: ${t.font.weight.strong};
`;

/** Base look shared by the cards you pick from (Option, ChoiceItem). */
export const pickCardStyles = (t: DefaultTheme) => css`
  ${t.text.bodyRegular}
  box-sizing: border-box;
  padding: ${t.spacing[300]} ${t.spacing[400]};
  border-radius: ${t.radius.m};
  background: ${t.colors.components.fill.primary};
  box-shadow: inset 0 0 0 1px ${t.colors.core.outline};
  color: ${t.colors.core.glyph.secondary};
`;

/** The Option's <button>. Use it as a selector (`${OptionRoot}`). */
export const OptionRoot = styled.button<{ $selected: boolean }>`
  ${({ theme: t, $selected }) => css`
    ${interactive(t)}
    border: 0;
    margin: 0;
    text-align: center;
    appearance: none;
    ${pickCardStyles(t)}
    ${$selected && pickedCardStyles(t)}

    &:disabled {
      opacity: ${t.disabledOpacity};
    }
  `}
`;

/** Smaller second line under the label of an Option or ChoiceItem. */
export const PickCardSub = styled.span`
  ${({ theme: t }) => css`
    ${t.text.footnoteRegular}
    display: block;
    color: ${t.colors.core.glyph.secondary};
  `}
`;

export interface OptionProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  subLabel?: ReactNode;
  children: ReactNode;
}

/** DIMI UI KIT "_Option": one choice of an OptionPicker. */
export function Option({
  selected = false,
  subLabel,
  type = 'button',
  children,
  ...rest
}: OptionProps) {
  return (
    <OptionRoot
      type={type}
      role="radio"
      aria-checked={selected}
      $selected={selected}
      {...rest}
    >
      {children}
      {subLabel && <PickCardSub>{subLabel}</PickCardSub>}
    </OptionRoot>
  );
}

/* ---------- Segment ---------- */

export interface SegmentLook {
  selected?: boolean;
  /** The segment is itself a button or link (with the Interaction overlay). */
  interactive?: boolean;
}

/** Selected look of a Segment. */
export const segmentSelectedStyles = (t: DefaultTheme) => css`
  background: ${t.colors.components.translucent.interactive};
  color: ${t.colors.core.glyph.primary};
  font-weight: ${t.font.weight.strong};
`;

/** The kit Segment's look. Also used for tab links and native radio labels. */
export const segmentStyles = (
  t: DefaultTheme,
  { selected = false, interactive: own = true }: SegmentLook = {},
) => css`
  ${own && interactive(t)}
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${t.spacing[200]};
  box-sizing: border-box;
  border: 0;
  margin: 0;
  min-height: 40px;
  padding: ${t.spacing[200]} ${t.spacing[300]};
  border-radius: ${t.radius.xs};
  background: transparent;
  color: ${t.colors.core.glyph.secondary};
  font-family: ${t.font.family};
  font-size: ${t.font.size.body};
  line-height: ${t.font.lineHeight.body};
  letter-spacing: ${t.font.letterSpacing.body};
  font-weight: ${t.font.weight.regular};
  white-space: nowrap;
  appearance: none;
  ${selected && segmentSelectedStyles(t)}
`;

/** The Segment's <button>. Use it as a selector (`${SegmentRoot}`). */
export const SegmentRoot = styled.button<{ $selected: boolean }>`
  ${({ theme: t, $selected }) => segmentStyles(t, { selected: $selected })}
`;

const SegmentLabel = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
`;

export interface SegmentProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  leadingIcon?: KitIcon;
  children: ReactNode;
}

/** DIMI UI KIT "_Segment": one tab of a SegmentedControl. */
export function Segment({
  selected = false,
  leadingIcon,
  type = 'button',
  children,
  ...rest
}: SegmentProps) {
  return (
    <SegmentRoot
      type={type}
      role="tab"
      aria-selected={selected}
      $selected={selected}
      {...rest}
    >
      <IconSize value={20}>
        {leadingIcon && <Icon icon={leadingIcon} />}
        <SegmentLabel>{children}</SegmentLabel>
      </IconSize>
    </SegmentRoot>
  );
}
