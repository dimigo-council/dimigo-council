/* 목록의 한 줄 */
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import styled, { css } from 'styled-components';
import {
  Icon,
  IconSvg,
  resetButton,
  type KitIcon,
} from '../../dimi-ui-kit/index.ts';
import { iconArrowForwardIos } from '../../dimi-ui-kit/icons';
import { mobile } from '../../lib/useMobile.ts';

export const List = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;

  ${mobile} {
    /* 줄마다 위아래 12가 있다. 카드 제목과는 16, 카드 가장자리와도 16이 되게 당긴다. */
    * + & {
      margin-top: -8px;
    }
    section > &:only-child {
      margin-block: -12px;
    }
  }
`;

const rowLinkStyles = css`
  ${({ theme: t }) => css`
    color: inherit;
    text-decoration: none;

    &::after {
      content: '';
      position: absolute;
      inset: 0;
    }
    &:hover::after {
      background: ${t.colors.components.interaction.hover};
    }
    &:focus-visible {
      outline: none;
    }
    &:focus-visible::after {
      outline: 2px solid ${t.colors.core.status.accent};
      outline-offset: -2px;
    }
  `}
`;

/** 행 전체를 덮는 제목 링크. 행은 position: relative여야 한다. */
export const RowLink = styled(Link)`
  ${rowLinkStyles}
`;
/** 밖으로 나가는 링크 */
export const RowAnchor = styled.a`
  ${rowLinkStyles}
`;

/** 행 전체를 덮는 버튼 */
export const RowButton = styled.button.attrs({ type: 'button' })`
  ${resetButton}
  ${rowLinkStyles}
  cursor: pointer;
`;

/* ---------- ListRow: 활동·질의·기록 목록 (Figma ListRow) ---------- */

const ListRowRoot = styled.li`
  ${({ theme: t }) => css`
    position: relative;
    display: flex;
    align-items: center;
    gap: ${t.spacing[400]};
    padding: ${t.spacing[400]} ${t.spacing[500]};
    border-bottom: 1px solid ${t.colors.core.outline};

    &:last-child {
      border-bottom: 0;
    }
    /* 모바일: 배지와 날짜 / 제목 / 설명 */
    ${mobile} {
      display: grid;
      grid-template:
        'badges date' auto
        'title title' auto
        'meta meta' auto / minmax(0, 1fr) auto;
      gap: ${t.spacing[100]} ${t.spacing[200]};
      padding: ${t.spacing[300]} 0;
      border-bottom-color: ${t.colors.core.line};
    }
  `}
`;

const ListRowMain = styled.div`
  display: grid;
  flex: 1;
  gap: ${({ theme }) => theme.spacing[50]};
  min-width: 0;

  ${mobile} {
    display: contents;
  }
`;

const ListRowBadges = styled.span`
  display: contents;

  ${mobile} {
    display: flex;
    flex-wrap: wrap;
    grid-area: badges;
    gap: ${({ theme }) => theme.spacing[100]};
  }
`;

const ListRowTitle = styled.h3`
  ${({ theme: t }) => css`
    ${t.text.bodyStrong}
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${t.spacing[100]} ${t.spacing[200]};
    margin: 0;
    color: ${t.colors.core.glyph.primary};

    ${mobile} {
      display: contents;

      > a {
        grid-area: title;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
  `}
`;

const ListRowText = styled.p`
  ${({ theme: t }) => css`
    ${t.text.footnoteRegular}
    margin: 0;
    color: ${t.colors.core.glyph.secondary};

    ${mobile} {
      grid-area: meta;
    }
  `}
`;

const ListRowAside = styled(ListRowText).attrs({ as: 'div' })`
  ${({ theme: t }) => css`
    display: flex;
    flex: none;
    align-items: center;
    gap: ${t.spacing[400]};

    > ${IconSvg} {
      color: ${t.colors.core.glyph.quaternary};
    }
    ${mobile} {
      grid-area: date;

      > ${IconSvg} {
        display: none;
      }
    }
  `}
`;

export interface ListRowProps {
  title: string;
  to: string;
  /** 제목 옆 배지 */
  badges?: ReactNode;
  /** 제목 아래 한 줄 */
  meta?: ReactNode;
  /** 오른쪽 날짜 */
  date?: ReactNode;
  headingLevel?: 2 | 3;
  selected?: boolean;
}

export function ListRow({
  title,
  to,
  badges,
  meta,
  date,
  headingLevel = 3,
}: ListRowProps) {
  return (
    <ListRowRoot>
      <ListRowMain>
        <ListRowTitle as={`h${headingLevel}`}>
          <RowLink to={to}>{title}</RowLink>
          <ListRowBadges>{badges}</ListRowBadges>
        </ListRowTitle>
        {meta && <ListRowText>{meta}</ListRowText>}
      </ListRowMain>
      <ListRowAside>
        {date}
        <Icon icon={iconArrowForwardIos} size={16} />
      </ListRowAside>
    </ListRowRoot>
  );
}

/* ---------- ItemRow: 카드 안의 연결된 항목·설정·검색 결과 (Figma Item Row) ---------- */

const ItemRowRoot = styled.li`
  ${({ theme: t }) => css`
    position: relative;
    display: flex;
    align-items: center;
    gap: ${t.spacing[300]};
    padding: ${t.spacing[300]} 0;
    border-bottom: 1px solid ${t.colors.core.line};

    &:last-child {
      border-bottom: 0;
    }
    > ${IconSvg} {
      color: ${t.colors.core.glyph.secondary};
    }
  `}
`;

const ItemRowText = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    flex: 1;
    gap: ${t.spacing[50]};
    min-width: 0;

    > :first-child {
      ${t.text.bodyStrong}
      color: ${t.colors.core.glyph.primary};
      overflow-wrap: anywhere;
    }
    > :nth-child(2) {
      ${t.text.footnoteRegular}
      color: ${t.colors.core.glyph.secondary};
    }
  `}
`;

/** 오른쪽 배지·버튼·숫자. 행 링크보다 위에 있어 따로 눌린다. */
const ItemRowAside = styled.div<{ $above: boolean }>`
  ${({ theme: t, $above }) => css`
    ${t.text.footnoteRegular}
    ${$above && 'position: relative; z-index: 1;'}
    display: flex;
    flex: none;
    align-items: center;
    gap: ${t.spacing[200]};
    color: ${t.colors.core.glyph.secondary};
  `}
`;

export interface ItemRowProps {
  icon?: KitIcon;
  /** 아이콘 대신 앞에 두는 것 (프로필 사진) */
  lead?: ReactNode;
  title: ReactNode;
  text?: ReactNode;
  /** 있으면 행 전체가 링크다 */
  to?: string;
  aside?: ReactNode;
  /** aside가 버튼이다 */
  asideAction?: boolean;
}

export function ItemRow({
  icon,
  lead,
  title,
  text,
  to,
  aside,
  asideAction = false,
}: ItemRowProps) {
  return (
    <ItemRowRoot>
      {icon ? <Icon icon={icon} size={24} /> : lead}
      <ItemRowText>
        <span>{to ? <RowLink to={to}>{title}</RowLink> : title}</span>
        {text && <span>{text}</span>}
      </ItemRowText>
      {aside && <ItemRowAside $above={asideAction}>{aside}</ItemRowAside>}
    </ItemRowRoot>
  );
}

/* ---------- 이름과 값 (Figma Info) ---------- */

const InfoRoot = styled.dl`
  ${({ theme: t }) => css`
    margin: 0;

    > div {
      display: grid;
      grid-template-columns: 64px minmax(0, 1fr);
      gap: ${t.spacing[300]};
      padding: ${t.spacing[200]} 0;
    }
    dt {
      ${t.text.footnoteRegular}
      color: ${t.colors.core.glyph.secondary};
    }
    dd {
      ${t.text.calloutRegular}
      margin: 0;
      color: ${t.colors.core.glyph.primary};
      overflow-wrap: anywhere;
      white-space: pre-wrap;
    }
  `}
`;

export function InfoList({
  items,
}: {
  /** 값이 비어 있으면 그 줄을 뺀다 */
  items: [name: string, value: ReactNode][];
}) {
  return (
    <InfoRoot>
      {items
        .filter(([, value]) => value)
        .map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
    </InfoRoot>
  );
}
