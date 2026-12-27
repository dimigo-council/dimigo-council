/* 일정 */
import { Link } from 'react-router';
import styled, { css } from 'styled-components';
import {
  chipStyles,
  interactive,
  resetButton,
} from '../../dimi-ui-kit/index.ts';

/** 한 시간의 높이 */
export const HOUR_HEIGHT = 56;

export const Toolbar = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: ${t.spacing[300]};

    > div {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: ${t.spacing[200]};
    }
  `}
`;

/** 내 일정은 늘 보이므로 누를 수 없는 칩이다. */
export const FixedChip = styled.span`
  ${({ theme }) => chipStyles(theme, { selected: true, interactive: false })}
`;

/** 좁은 화면에서는 달력만 옆으로 움직인다. */
export const Scroll = styled.div`
  ${({ theme: t }) => css`
    border: 1px solid ${t.colors.core.outline};
    border-radius: ${t.radius.l};
    overflow-x: auto;
  `}
`;

export const EventLink = styled(Link)`
  ${({ theme: t }) => css`
    ${interactive(t)}
    ${t.text.captionStrong}
    box-sizing: border-box;
    display: block;
    padding: ${t.spacing[100]} ${t.spacing[200]};
    border-radius: ${t.radius.s};
    overflow: hidden;
    background: ${t.colors.core.status.translucent.accent};
    color: ${t.colors.core.glyph.primary};
    text-decoration: none;
    text-overflow: ellipsis;
    white-space: nowrap;

    > small {
      ${t.text.captionRegular}
      display: block;
      color: ${t.colors.core.glyph.secondary};
    }
  `}
`;

/* ---------- 월 ---------- */

export const Month = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    min-width: 720px;

    > span {
      ${t.text.footnoteRegular}
      padding: ${t.spacing[200]};
      color: ${t.colors.core.glyph.secondary};
      text-align: center;
    }
  `}
`;

export const Day = styled.div<{ $outside: boolean }>`
  ${({ theme: t, $outside }) => css`
    ${t.text.calloutRegular}
    display: flex;
    flex-direction: column;
    gap: ${t.spacing[100]};
    min-width: 0;
    min-height: 120px;
    padding: ${t.spacing[200]};
    box-sizing: border-box;
    border-top: 1px solid ${t.colors.core.line};
    border-right: 1px solid ${t.colors.core.line};
    color: ${$outside ? t.colors.core.glyph.quaternary : t.colors.core.glyph.primary};

    &:nth-child(7n) {
      border-right: 0;
    }
    > time {
      display: grid;
      place-items: center;
      width: 24px;
      height: 24px;
      border-radius: ${t.radius.circle};
    }
    > time[aria-current] {
      background: ${t.colors.core.status.accent};
      color: ${t.colors.core.onColor.primary};
    }
  `}
`;

/* ---------- 주 ---------- */

const weekColumns = css`
  display: grid;
  grid-template-columns: 72px repeat(7, minmax(0, 1fr));
`;

export const Week = styled.div`
  min-width: 840px;
`;

export const WeekHead = styled.div`
  ${({ theme: t }) => css`
    ${weekColumns}

    > div {
      ${t.text.footnoteRegular}
      display: grid;
      justify-items: center;
      padding: ${t.spacing[200]} 0;
      color: ${t.colors.core.glyph.secondary};
    }
    strong {
      ${t.text.headlineStrong}
      color: ${t.colors.core.glyph.primary};
    }
    > [aria-current],
    > [aria-current] strong {
      color: ${t.colors.core.glyph.accent};
    }
  `}
`;

export const AllDay = styled.div`
  ${({ theme: t }) => css`
    ${t.text.captionRegular}
    ${weekColumns}
    border-block: 1px solid ${t.colors.core.line};
    color: ${t.colors.core.glyph.secondary};

    > span {
      padding: ${t.spacing[200]};
    }
    > div {
      display: grid;
      align-content: start;
      gap: ${t.spacing[100]};
      min-width: 0;
      min-height: 32px;
      padding: ${t.spacing[100]};
      box-sizing: border-box;
    }
  `}
`;

export const Hours = styled.div`
  ${({ theme: t }) => css`
    ${weekColumns}

    > div {
      position: relative;
      min-width: 0;
    }
    > div + div {
      border-left: 1px solid ${t.colors.core.line};
      background: repeating-linear-gradient(
        transparent 0 ${HOUR_HEIGHT - 1}px,
        ${t.colors.core.line} ${HOUR_HEIGHT - 1}px ${HOUR_HEIGHT}px
      );
    }
    > div > span {
      ${t.text.captionRegular}
      display: block;
      box-sizing: border-box;
      height: ${HOUR_HEIGHT}px;
      padding: ${t.spacing[100]} ${t.spacing[200]};
      color: ${t.colors.core.glyph.secondary};
    }
    ${EventLink} {
      position: absolute;
    }
  `}
`;

/* ---------- 모바일 ---------- */

export const Scope = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[200]};
`;

/** 달 이름 · 오늘 · 앞뒤 */
export const MobileHead = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    align-items: center;
    gap: ${t.spacing[100]};
    margin-bottom: ${t.spacing[200]};

    > span {
      display: flex;
      gap: ${t.spacing[550]};
      margin-left: auto;
    }
    > span > button::before {
      content: '';
      position: absolute;
      inset: -12px;
    }
  `}
`;

export const MiniMonth = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    row-gap: ${t.spacing[200]};

    > span {
      ${t.text.footnoteRegular}
      color: ${t.colors.core.glyph.secondary};
      text-align: center;
    }
  `}
`;

export const MiniDay = styled.button<{ $outside: boolean }>`
  ${({ theme: t, $outside }) => css`
    ${interactive(t, { radius: 'm' })}
    ${resetButton}
    ${t.text.calloutRegular}
    display: grid;
    justify-items: center;
    align-content: start;
    gap: ${t.spacing[100]};
    height: 48px;
    padding-top: ${t.spacing[100]};
    color: ${$outside ? t.colors.core.glyph.quaternary : t.colors.core.glyph.primary};

    b {
      display: grid;
      place-items: center;
      width: 28px;
      height: 28px;
      border-radius: ${t.radius.circle};
      font-weight: inherit;
    }
    &[aria-current] b {
      box-shadow: inset 0 0 0 1px ${t.colors.core.status.accent};
    }
    &[aria-pressed='true'] b {
      background: ${t.colors.core.status.accent};
      color: ${t.colors.core.onColor.primary};
    }
    i {
      display: flex;
      gap: ${t.spacing[50]};
    }
    u {
      width: 6px;
      height: 6px;
      border-radius: ${t.radius.circle};
      background: ${t.colors.core.status.accent};
    }
  `}
`;

export const Events = styled.ul`
  ${({ theme: t }) => css`
    margin: 0;
    padding: 0;
    list-style: none;

    > li {
      position: relative;
      display: flex;
      align-items: center;
      gap: ${t.spacing[300]};
      padding: ${t.spacing[300]} 0;
      border-bottom: 1px solid ${t.colors.core.line};
    }
    > li:last-child {
      border-bottom: 0;
    }
    > li::before {
      content: '';
      align-self: stretch;
      width: 4px;
      border-radius: ${t.radius.xs};
      background: ${t.colors.core.status.accent};
    }
    > li > div {
      display: grid;
      flex: 1;
      gap: ${t.spacing[50]};
      min-width: 0;
    }
    strong {
      ${t.text.bodyStrong}
      color: ${t.colors.core.glyph.primary};
      overflow-wrap: anywhere;
    }
    div > span {
      ${t.text.footnoteRegular}
      color: ${t.colors.core.glyph.secondary};
    }
    svg {
      color: ${t.colors.core.glyph.secondary};
    }
  `}
`;

export const NoEvent = styled.p`
  ${({ theme: t }) => css`
    ${t.text.calloutRegular}
    margin: 0;
    padding: ${t.spacing[400]} 0;
    color: ${t.colors.core.glyph.secondary};
  `}
`;

/** 주 보기의 하루: 요일과 날짜, 그날의 일정 */
export const AgendaDay = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    grid-template-columns: 36px minmax(0, 1fr);
    gap: ${t.spacing[300]};
    padding: ${t.spacing[200]} 0;

    > div {
      ${t.text.footnoteRegular}
      display: grid;
      align-content: start;
      justify-items: center;
      padding-top: ${t.spacing[200]};
      color: ${t.colors.core.glyph.secondary};
    }
    > div > strong {
      ${t.text.headlineStrong}
      color: ${t.colors.core.glyph.primary};
    }
    &[aria-current] > div,
    &[aria-current] > div > strong {
      color: ${t.colors.core.glyph.accent};
    }
  `}
`;

export const Person = styled.div`
  ${({ theme: t }) => css`
    ${t.text.bodyStrong}
    display: flex;
    align-items: center;
    gap: ${t.spacing[300]};
    color: ${t.colors.core.glyph.primary};
  `}
`;
