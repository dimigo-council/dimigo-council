import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  SelectHTMLAttributes,
} from 'react';
import styled, { css, type DefaultTheme } from 'styled-components';
import { Icon, IconSvg } from './Icon';
import { iconCheck, iconKeyboardArrowDown } from './icons.generated';
import { InputBox, inputFieldStyles } from './Input';
import { interactive } from './styles';

/* ---------- Menu ---------- */

/** The floating panel shared by Menu, Dropdown and the date and time pickers. */
export const floatingPanelStyles = (t: DefaultTheme) => css`
  box-sizing: border-box;
  border: 0;
  border-radius: ${t.radius.xl};
  background: ${t.colors.background.primary};
  box-shadow:
    inset 0 0 0 1px ${t.colors.core.outline},
    ${t.shadow.floating};
  color: ${t.colors.core.glyph.primary};
`;

/** The kit Menu's panel. */
export const menuStyles = (t: DefaultTheme) => css`
  ${floatingPanelStyles(t)}
  padding: ${t.spacing[100]};
`;

/** One row of the kit Menu, without its Interaction overlay. */
export const menuItemStyles = (t: DefaultTheme) => css`
  ${t.text.bodyRegular}
  display: flex;
  align-items: center;
  gap: ${t.spacing[200]};
  box-sizing: border-box;
  width: 100%;
  min-height: 40px;
  margin: 0;
  border: 0;
  padding: ${t.spacing[200]} ${t.spacing[300]};
  border-radius: ${t.radius.m};
  background: none;
  color: ${t.colors.core.glyph.primary};
  text-align: left;
  text-decoration: none;
  cursor: pointer;
`;

const MenuRoot = styled.div`
  ${({ theme: t }) => menuStyles(t)}
`;

/** DIMI UI KIT "Menu". Opening, closing and placing it is up to the caller. */
export function Menu(props: HTMLAttributes<HTMLDivElement>) {
  return <MenuRoot role="menu" {...props} />;
}

const MenuItemRoot = styled.button`
  ${({ theme: t }) => css`
    ${interactive(t)}
    ${menuItemStyles(t)}
    appearance: none;

    > span {
      flex: 1;
      min-width: 0;
    }
    > ${IconSvg} {
      color: ${t.colors.core.status.accent};
    }
    &:disabled {
      opacity: ${t.disabledOpacity};
    }
  `}
`;

export interface MenuItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Shows the check mark. Leave it out when the menu holds actions, not choices. */
  selected?: boolean;
}

/** DIMI UI KIT "_MenuItem". */
export function MenuItem({ selected, children, ...rest }: MenuItemProps) {
  return (
    <MenuItemRoot
      type="button"
      role={selected === undefined ? 'menuitem' : 'menuitemradio'}
      aria-checked={selected}
      {...rest}
    >
      <span>{children}</span>
      {selected && <Icon icon={iconCheck} size={24} />}
    </MenuItemRoot>
  );
}

/* ---------- Dropdown ---------- */

const checkMask = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='${iconCheck.d}'/%3E%3C/svg%3E")`;

/**
 * Draws a native <select>'s list as the kit Menu in browsers with customizable selects.
 * Other browsers keep the system list, so keyboard and touch behavior stay native everywhere.
 */
export const selectPickerStyles = (t: DefaultTheme) => css`
  option {
    background-color: ${t.colors.background.primary};
    color: ${t.colors.core.glyph.primary};
  }

  @supports (appearance: base-select) {
    &,
    &::picker(select) {
      appearance: base-select;
    }
    &::picker-icon {
      display: none;
    }
    &::picker(select) {
      ${menuStyles(t)}
      margin-block: ${t.spacing[100]};
    }
    option {
      ${menuItemStyles(t)}
      outline: none;
    }
    option::checkmark {
      content: '';
      order: 1;
      flex: none;
      width: 24px;
      height: 24px;
      margin-left: auto;
      background: ${t.colors.core.status.accent};
      mask: ${checkMask} center / 24px no-repeat;
    }
    option:hover {
      background-color: ${t.colors.components.interaction.hover};
    }
    option:focus-visible {
      background-color: ${t.colors.components.interaction.focused};
    }
    option:disabled {
      opacity: ${t.disabledOpacity};
      cursor: not-allowed;
    }
  }
`;

/** Turns the arrow next to a select over while its list is open. */
export const selectArrowStyles = css`
  @supports (appearance: base-select) {
    &:has(select:open) > ${IconSvg} {
      transform: rotate(180deg);
    }
  }
`;

/** The Dropdown's container. Use it as a selector (`${DropdownBox}`) to size dropdowns. */
export const DropdownBox = styled(InputBox)`
  position: relative;
  padding: 0;

  > ${IconSvg} {
    position: absolute;
    right: ${({ theme }) => theme.spacing[400]};
    pointer-events: none;
  }
  ${selectArrowStyles}
`;

const DropdownSelect = styled.select`
  ${({ theme: t }) => css`
    ${inputFieldStyles(t)}
    padding: ${t.spacing[300]} calc(${t.spacing[400]} + 24px + ${t.spacing[200]})
      ${t.spacing[300]} ${t.spacing[400]};
    border-radius: ${t.radius.m};
    /* 긴 값이 화살표 아래로 들어가지 않게 글자 영역에서 자른다. */
    overflow: clip;
    overflow-clip-margin: content-box;
    text-overflow: ellipsis;
    white-space: nowrap;
    appearance: none;
    cursor: pointer;
    ${selectPickerStyles(t)}

    &:disabled {
      cursor: not-allowed;
    }
  `}
`;

export interface DropdownProps extends SelectHTMLAttributes<HTMLSelectElement> {
  /** Kit Type=Error. */
  error?: boolean;
  containerClassName?: string;
}

/** DIMI UI KIT "Dropdown". Pass the choices as <option> children. */
export function Dropdown({
  error,
  disabled,
  containerClassName,
  ...rest
}: DropdownProps) {
  return (
    <DropdownBox
      className={containerClassName}
      $error={error}
      $disabled={disabled}
    >
      <DropdownSelect
        aria-invalid={error || undefined}
        disabled={disabled}
        {...rest}
      />
      <Icon icon={iconKeyboardArrowDown} size={24} />
    </DropdownBox>
  );
}
