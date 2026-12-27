/* 설문 카드 · 설문 참여 · 설문 만들기 · 설문 결과 */
import styled, { css } from 'styled-components';
import { ButtonRoot } from '../../dimi-ui-kit/index.ts';
import { Card } from '../../components/ui/index.ts';
import { mobile } from '../../lib/useMobile.ts';

/* ---------- 목록 ---------- */

/** 384 카드 3열 */
export const Grid = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr));
  gap: ${({ theme }) => theme.spacing[550]};
  margin: 0;
  padding: 0;
  list-style: none;

  ${mobile} {
    gap: ${({ theme }) => theme.spacing[400]};
  }
`;

export const SurveyBody = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    flex-direction: column;
    gap: ${t.spacing[400]};
    height: 100%;

    h3 {
      ${t.text.bodyStrong}
      margin: 0;
      color: ${t.colors.core.glyph.primary};
    }
    > p {
      ${t.text.calloutRegular}
      flex: 1;
      margin: 0;
      color: ${t.colors.core.glyph.secondary};
    }
    ${mobile} {
      gap: ${t.spacing[300]};

      > h3 + p {
        margin-top: -8px;
      }
    }
  `}
`;

export const CardButtons = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[200]};

  > ${ButtonRoot} {
    flex: 1 1 0;
    min-width: 0;
  }
`;

/** 목록 아래 질의 안내 */
export const InquiryCta = styled(Card).attrs({ $wide: true })`
  ${({ theme: t }) => css`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: ${t.spacing[400]};

    h2 {
      ${t.text.bodyStrong}
      margin: 0;
      color: ${t.colors.core.glyph.primary};
    }
    p {
      ${t.text.calloutRegular}
      margin: 0;
      color: ${t.colors.core.glyph.secondary};
    }
    ${mobile} {
      gap: ${t.spacing[300]};

      > a {
        width: 100%;
      }
    }
  `}
`;

/* ---------- 문항 ---------- */

/** 문항 카드: 줄 사이 20 */
export const Sheet = styled(Card).attrs({ $wide: true })`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${({ theme }) => theme.spacing[500]};
`;

/** 모바일의 문항 번호 1 / 4 */
export const QuestionNumber = styled.span`
  ${({ theme }) => theme.text.footnoteStrong}
  color: ${({ theme }) => theme.colors.core.glyph.accent};
`;

/** 모바일 결과의 문항: 제목과 막대 */
export const MobileBars = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[400]};
`;

export const Question = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[500]};
  min-width: 0;

  ${mobile} {
    gap: ${({ theme }) => theme.spacing[200]};
  }
`;

export const QuestionTitle = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    gap: ${t.spacing[150]};

    > h2,
    > h3 {
      ${t.text.headlineStrong}
      margin: 0;
      color: ${t.colors.core.glyph.primary};
    }
  `}
`;

/** 답변 확인: 문항과 내 답 */
export const Review = styled.dl`
  ${({ theme: t }) => css`
    margin: 0;

    > div {
      display: grid;
      gap: ${t.spacing[50]};
      padding: ${t.spacing[400]} 0;
      border-bottom: 1px solid ${t.colors.core.line};
    }
    > div:first-child {
      padding-top: 0;
    }
    > div:last-child {
      padding-bottom: 0;
      border-bottom: 0;
    }
    dt {
      ${t.text.calloutRegular}
      color: ${t.colors.core.glyph.secondary};
    }
    dd {
      ${t.text.bodyStrong}
      margin: 0;
      color: ${t.colors.core.glyph.primary};
      overflow-wrap: anywhere;
      white-space: pre-wrap;
    }
  `}
`;

/* ---------- 만들기 ---------- */

/** 문항 하나 */
export const QuestionBox = styled.fieldset`
  ${({ theme: t }) => css`
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: ${t.spacing[300]};
    min-width: 0;
    margin: 0;
    padding: ${t.spacing[500]};
    border: 0;
    border-radius: ${t.radius.l};
    background: ${t.colors.background.secondary};
  `}
`;

/** 한 줄: 늘어나는 입력칸 + 작은 버튼들 */
export const EditorRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[300]};

  > div {
    flex: 1;
    min-width: 0;
  }
`;

export const Between = styled.div`
  ${({ theme: t }) => css`
    ${t.text.calloutStrong}
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: ${t.colors.core.glyph.primary};
  `}
`;

export const ChipRow = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[200]};
`;

export const GradePicker = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[200]};

  > button {
    flex: 1 1 0;
    min-width: 0;
  }
`;

export const EditorButtons = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[500]};

  > :last-child {
    flex: 1;
  }
`;

/* ---------- 결과 ---------- */

/** 응답자 · 참여율 · 마감까지 */
export const Stats = styled.dl`
  ${({ theme: t }) => css`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: ${t.spacing[400]};
    margin: 0;

    > div {
      display: grid;
      gap: ${t.spacing[200]};
      padding: ${t.spacing[400]};
      border-radius: ${t.radius.l};
      background: ${t.colors.background.secondary};
    }
    dt {
      ${t.text.footnoteRegular}
      color: ${t.colors.core.glyph.secondary};
    }
    dd {
      ${t.text.headlineStrong}
      margin: 0;
      color: ${t.colors.core.glyph.primary};
    }
    ${mobile} {
      gap: ${t.spacing[200]};

      > div {
        gap: 0;
        padding: ${t.spacing[300]};
        border-radius: ${t.radius.m};
      }
    }
  `}
`;

/** 옵션별 투표 수: 이름 · 막대 · 수 */
export const Bars = styled.ul`
  ${({ theme: t }) => css`
    ${t.text.calloutStrong}
    display: grid;
    gap: ${t.spacing[400]};
    margin: 0;
    padding: 0;
    color: ${t.colors.core.glyph.primary};
    list-style: none;

    > li {
      display: grid;
      grid-template-columns: 150px minmax(0, 1fr) 112px;
      align-items: center;
      gap: ${t.spacing[400]};

      @media (max-width: 600px) {
        grid-template-columns: minmax(0, 1fr) auto;

        > :nth-child(2) {
          order: 1;
          grid-column: 1 / -1;
        }
      }
    }
    > li > :last-child {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
  `}
`;

export const Bar = styled.span<{ $ratio: number }>`
  ${({ theme: t, $ratio }) => css`
    display: block;
    height: 12px;
    border-radius: ${t.radius.circle};
    overflow: hidden;
    background: ${t.colors.components.translucent.primary};

    &::before {
      content: '';
      display: block;
      width: ${Math.min(1, $ratio) * 100}%;
      height: 100%;
      border-radius: inherit;
      background: ${t.colors.core.status.accent};
      transition: width 200ms ease-out;
    }
  `}
`;

export const TextAnswers = styled.ul`
  ${({ theme: t }) => css`
    ${t.text.paragraphSmall}
    margin: 0;
    padding: 0;
    color: ${t.colors.core.glyph.primary};
    list-style: none;

    > li {
      padding: ${t.spacing[300]} 0;
      border-bottom: 1px solid ${t.colors.core.line};
      overflow-wrap: anywhere;
      white-space: pre-wrap;
    }
    > li:last-child {
      border-bottom: 0;
    }
  `}
`;

/** 학년·반별 투표 수 */
export const TableScroll = styled.div`
  overflow-x: auto;
`;

export const ClassTable = styled.table`
  ${({ theme: t }) => css`
    ${t.text.calloutRegular}
    width: 100%;
    border-collapse: collapse;
    color: ${t.colors.core.glyph.primary};
    font-variant-numeric: tabular-nums;

    th,
    td {
      padding: ${t.spacing[300]} ${t.spacing[200]};
      border-bottom: 1px solid ${t.colors.core.line};
      text-align: right;
    }
    th:first-child {
      padding-left: 0;
      text-align: left;
      white-space: nowrap;
    }
    th:last-child,
    td:last-child {
      padding-right: 0;
    }
    tbody tr:last-child > * {
      border-bottom: 0;
    }
    thead th {
      ${t.text.footnoteRegular}
      color: ${t.colors.core.glyph.secondary};
    }
    tbody th {
      ${t.text.calloutStrong}
    }
  `}
`;

export const Toolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[300]};
`;
