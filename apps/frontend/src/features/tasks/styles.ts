/* 업무 보드 */
import styled, { css } from 'styled-components';
import { mobile } from '../../lib/useMobile.ts';
import type { TaskStatus } from './api.ts';

export const Toolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[200]};
`;

export const Board = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    align-items: start;
    gap: ${t.spacing[400]};
    /* 보드 카드의 안쪽 여백은 16이다. */
    margin: -${t.spacing[200]};

    @media (max-width: 1000px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    @media (max-width: 600px) {
      grid-template-columns: minmax(0, 1fr);
      margin: 0;
    }
  `}
`;

export const Column = styled.section`
  ${({ theme: t }) => css`
    display: grid;
    gap: ${t.spacing[300]};
    padding: ${t.spacing[300]};
    border-radius: ${t.radius.l};
    background: ${t.colors.components.fill.primary};
  `}
`;

export const ColumnTitle = styled.h2<{ $status: TaskStatus }>`
  ${({ theme: t, $status }) => css`
    ${t.text.bodyStrong}
    display: flex;
    align-items: center;
    gap: ${t.spacing[200]};
    margin: 0;
    padding: ${t.spacing[100]} ${t.spacing[100]} 0;
    color: ${t.colors.core.glyph.primary};

    &::before {
      content: '';
      width: 6px;
      height: 6px;
      border-radius: ${t.radius.circle};
      background: ${
        {
          예정됨: t.colors.core.glyph.tertiary,
          '진행 중': t.colors.core.status.accent,
          '검토 요청': t.colors.core.status.info,
          완료: t.colors.core.status.positive,
        }[$status]
      };
    }
    > span {
      ${t.text.bodyRegular}
      color: ${t.colors.core.glyph.secondary};
    }
  `}
`;

export const Cards = styled.ul`
  display: grid;
  gap: ${({ theme }) => theme.spacing[300]};
  margin: 0;
  padding: 0;
  list-style: none;

  ${mobile} {
    gap: ${({ theme }) => theme.spacing[400]};
  }
`;

export const TaskCard = styled.li<{ $done: boolean }>`
  ${({ theme: t, $done }) => css`
    position: relative;
    display: grid;
    gap: ${t.spacing[300]};
    padding: ${t.spacing[400]};
    border: 1px solid ${t.colors.core.outline};
    border-radius: ${t.radius.l};
    overflow: hidden;
    background: ${t.colors.background.primary};
    ${$done && 'opacity: 0.6;'}

    ${mobile} {
      gap: ${t.spacing[200]};
    }

    > h3 {
      ${t.text.bodyStrong}
      margin: 0;
      color: ${t.colors.core.glyph.primary};
    }
  `}
`;

/** 마감일과 담당자. 마감이 오늘이거나 지났으면 강조한다. */
export const CardFoot = styled.div<{ $due: boolean }>`
  ${({ theme: t, $due }) => css`
    ${t.text.footnoteRegular}
    display: flex;
    align-items: center;
    gap: ${t.spacing[150]};
    min-height: 24px;
    color: ${$due ? t.colors.core.glyph.accent : t.colors.core.glyph.secondary};

    > span {
      margin-left: auto;
    }
  `}
`;

/** 모바일 카드의 윗줄과 담당자 */
export const CardHead = styled.div<{ $due: boolean }>`
  ${({ theme: t, $due }) => css`
    ${t.text.footnoteRegular}
    display: flex;
    align-items: center;
    color: ${$due ? t.colors.core.glyph.accent : t.colors.core.glyph.secondary};

    > time {
      margin-left: auto;
    }
  `}
`;
export const CardPerson = styled.div`
  ${({ theme: t }) => css`
    ${t.text.footnoteRegular}
    display: flex;
    align-items: center;
    gap: ${t.spacing[200]};
    color: ${t.colors.core.glyph.secondary};
  `}
`;

export const EmptyColumn = styled.p`
  ${({ theme: t }) => css`
    ${t.text.footnoteRegular}
    margin: 0;
    padding: ${t.spacing[400]} ${t.spacing[100]};
    color: ${t.colors.core.glyph.secondary};
    text-align: center;
  `}
`;
