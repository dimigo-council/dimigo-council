import type { SelectHTMLAttributes } from 'react';
import styled, { css } from 'styled-components';
import {
  chipStyles,
  Icon,
  selectArrowStyles,
  selectPickerStyles,
} from '../../dimi-ui-kit/index.ts';
import { iconKeyboardArrowDown } from '../../dimi-ui-kit/icons';

const Root = styled.span`
  ${({ theme: t }) => css`
    ${chipStyles(t, { theme: 'outline', interactive: false })}
    position: relative;
    display: inline-flex;
    flex: none;
    align-items: center;
    min-width: 0;
    max-width: 100%;
    padding: 0;

    &:focus-within {
      box-shadow: inset 0 0 0 2px ${t.colors.core.status.accent};
    }
    > svg {
      position: absolute;
      right: ${t.spacing[300]};
      pointer-events: none;
    }
    ${selectArrowStyles}
  `}
`;

const Control = styled.select`
  ${({ theme: t }) => css`
    ${t.text.footnoteRegular}
    min-width: 0;
    max-width: 100%;
    margin: 0;
    padding: ${t.spacing[150]} calc(${t.spacing[300]} + 22px) ${t.spacing[150]}
      ${t.spacing[300]};
    border: 0;
    background: none;
    color: ${t.colors.core.glyph.secondary};
    appearance: none;
    /* 긴 값이 화살표 아래로 들어가지 않게 글자 영역에서 자른다. */
    overflow: clip;
    overflow-clip-margin: content-box;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;

    &:focus-visible {
      outline: none;
    }
    &:disabled {
      cursor: not-allowed;
    }
    ${selectPickerStyles(t)}
  `}
`;

/** kit Chip(Outline) 모양의 선택 상자: Figma "마감 임박순 ⌄", 설문 문항 형식 */
export function ChipSelect({
  className,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Root className={className}>
      <Control {...rest} />
      <Icon icon={iconKeyboardArrowDown} size={16} />
    </Root>
  );
}
