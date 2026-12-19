import type { ButtonHTMLAttributes } from 'react';
import styled, { css, type DefaultTheme } from 'styled-components';
import { Icon, type KitIcon } from './Icon';
import { IconSize } from './IconSize';
import {
  iconCheck,
  iconHeart,
  iconHeartFill,
  iconRemove,
  iconStar,
  iconStarFill,
} from './icons.generated';
import { interactive } from './styles';

export type ControlType =
  'toggle' | 'checkfill' | 'radio' | 'heart' | 'star' | 'check';

export interface ControlLook {
  type: ControlType;
  checked?: boolean;
  disabled?: boolean;
  /** The control is itself a button (with the Interaction overlay). */
  interactive?: boolean;
}

/** Checked look of the filled controls (Switch, Checkbox, Radio). */
export const controlCheckedStyles = (t: DefaultTheme, type: ControlType) => {
  const c = t.colors;
  switch (type) {
    case 'toggle':
      return css`
        background: ${c.core.status.accent};
        &::before {
          transform: translateX(24px);
        }
      `;
    case 'checkfill':
      return css`
        background: ${c.core.status.accent};
        box-shadow: none;
        color: ${c.core.onColor.primary};
      `;
    case 'radio':
      return css`
        background: ${c.core.status.accent};
        box-shadow: none;
        &::before {
          background: ${c.core.onColor.primary};
        }
      `;
    case 'star':
      return css`
        color: ${c.core.status.warning};
      `;
    default:
      return css`
        color: ${c.core.status.accent};
      `;
  }
};

/** The kit controls' look. Also used to draw native checkboxes, radios and switches. */
export const controlStyles = (
  t: DefaultTheme,
  {
    type,
    checked = false,
    disabled = false,
    interactive: own = true,
  }: ControlLook,
) => {
  const c = t.colors;
  const types: Record<ControlType, ReturnType<typeof css>> = {
    toggle: css`
      width: 48px;
      height: 24px;
      border-radius: ${t.radius.s};
      background: ${c.components.translucent.primary};

      &::before {
        content: '';
        position: absolute;
        top: 3px;
        left: 3px;
        width: 18px;
        height: 18px;
        border-radius: ${t.radius.xs};
        background: ${c.core.onColor.primary};
        transition: transform 160ms ease;
      }
    `,
    // The check mark only shows when checked, so it is transparent here.
    checkfill: css`
      width: 24px;
      height: 24px;
      padding: ${t.spacing[50]};
      border-radius: ${t.radius.s};
      box-shadow: inset 0 0 0 1px ${c.core.glyph.tertiary};
      color: transparent;
    `,
    radio: css`
      width: 24px;
      height: 24px;
      border-radius: ${t.radius.circle};
      box-shadow: inset 0 0 0 1px ${c.core.glyph.tertiary};

      &::before {
        content: '';
        width: 10px;
        height: 10px;
        border-radius: ${t.radius.circle};
        background: transparent;
      }
    `,
    check: css`
      color: ${c.core.glyph.tertiary};
    `,
    heart: css``,
    star: css``,
  };
  return css`
    ${
      own &&
      interactive(t, {
        inset: type === 'toggle' ? '0' : '-2px',
        radius:
          type === 'radio'
            ? 'circle'
            : type === 'checkfill' || type === 'check'
              ? 'm'
              : 's',
      })
    }
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    box-sizing: border-box;
    border: 0;
    margin: 0;
    padding: 0;
    background: none;
    color: ${c.core.glyph.primary};
    appearance: none;
    ${types[type]}
    ${checked && controlCheckedStyles(t, type)}
    ${disabled && `opacity: ${t.disabledOpacity};`}
  `;
};

/** The Control's root. Use it as a selector (`${ControlRoot}`). */
export const ControlRoot = styled.button<{
  $type: ControlType;
  $checked: boolean;
  $disabled?: boolean;
}>`
  ${({ theme: t, $type, $checked, $disabled }) =>
    controlStyles(t, { type: $type, checked: $checked, disabled: $disabled })}
`;

export interface ControlProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'onChange' | 'type'
> {
  type: ControlType;
  /** Kit "Status". */
  checked: boolean;
  /** Checkbox only: some of the items it stands for are checked. */
  indeterminate?: boolean;
  onChange?: (checked: boolean) => void;
  /** Accessible name when there is no visible label wired with aria-labelledby. */
  label?: string;
}

const icons: Partial<Record<ControlType, [off: KitIcon, on: KitIcon]>> = {
  heart: [iconHeart, iconHeartFill],
  star: [iconStar, iconStarFill],
  check: [iconCheck, iconCheck],
  checkfill: [iconCheck, iconCheck],
};

/**
 * The DIMI UI KIT on/off controls: "Switch" (toggle), "Checkbox" (checkfill, or check without
 * a box), "Radio" and "IconToggle" (heart, star).
 * Toggle uses role="switch", Radio role="radio", the rest role="checkbox".
 */
export function Control({
  type,
  checked,
  indeterminate = false,
  onChange,
  label,
  disabled,
  onClick,
  ...rest
}: ControlProps) {
  const role =
    type === 'toggle' ? 'switch' : type === 'radio' ? 'radio' : 'checkbox';
  const pair = icons[type];
  return (
    <ControlRoot
      type="button"
      role={role}
      aria-checked={indeterminate ? 'mixed' : checked}
      aria-label={label}
      disabled={disabled}
      $type={type}
      $checked={checked || indeterminate}
      $disabled={disabled}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented)
          onChange?.(type === 'radio' ? true : !checked);
      }}
      {...rest}
    >
      <IconSize value={type === 'checkfill' ? 20 : 24}>
        {pair && (
          <Icon
            icon={indeterminate ? iconRemove : checked ? pair[1] : pair[0]}
          />
        )}
      </IconSize>
    </ControlRoot>
  );
}
