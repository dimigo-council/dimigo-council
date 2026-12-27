/* 홈과 랜딩 */
import styled, { css } from 'styled-components';
import { mobile } from '../lib/useMobile.ts';

export const Metrics = styled.ul`
  ${({ theme: t }) => css`
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: ${t.spacing[500]};
    margin: 0;
    padding: 0;
    list-style: none;

    @media (max-width: 900px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: ${t.spacing[300]};
    }
    ${mobile} {
      gap: ${t.spacing[200]};
    }
  `}
`;

export const Metric = styled.li`
  ${({ theme: t }) => css`
    display: grid;
    gap: ${t.spacing[500]};
    padding: ${t.spacing[550]};
    border: 1px solid ${t.colors.core.outline};
    border-radius: ${t.radius.l};
    background: ${t.colors.background.primary};

    h2 {
      ${t.text.calloutRegular}
      margin: 0;
      color: ${t.colors.core.glyph.secondary};
    }
    strong {
      ${t.text.titleStrong}
      color: ${t.colors.core.glyph.primary};
    }
    strong > span {
      ${t.text.bodyRegular}
      margin-left: ${t.spacing[100]};
      color: ${t.colors.core.glyph.secondary};
    }
    ${mobile} {
      gap: 0;
      padding: ${t.spacing[300]} ${t.spacing[400]};

      h2 {
        ${t.text.footnoteRegular}
      }
      strong {
        ${t.text.headlineStrong}
      }
      strong > span {
        ${t.text.calloutRegular}
      }
    }
  `}
`;

/** 홈 오른쪽 카드의 한 줄: 배지, 제목, 날짜 */
export const HomeRow = styled.li`
  ${({ theme: t }) => css`
    ${t.text.bodyStrong}
    position: relative;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: ${t.spacing[200]};
    padding: ${t.spacing[300]} 0;
    border-bottom: 1px solid ${t.colors.core.line};
    color: ${t.colors.core.glyph.primary};

    &:last-child {
      border-bottom: 0;
    }
    > :nth-child(2) {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  `}
`;

export const Due = styled.time<{ $due: boolean }>`
  ${({ theme: t, $due }) => css`
    ${t.text.footnoteRegular}
    color: ${$due ? t.colors.core.glyph.accent : t.colors.core.glyph.secondary};
  `}
`;

/** 내 협업 요약의 수. 읽지 않은 멘션이 있으면 강조한다. */
export const Count = styled.span<{ $accent?: boolean }>`
  ${({ theme: t, $accent }) => css`
    ${t.text.bodyStrong}
    color: ${$accent ? t.colors.core.glyph.accent : t.colors.core.glyph.primary};
  `}
`;

/** 랜딩: 왼쪽 소개 400, 오른쪽 활동 추진 현황 */
export const Landing = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    grid-template-columns: 400px minmax(0, 1fr);
    align-items: center;
    gap: ${t.spacing[550]};

    @media (max-width: 960px) {
      grid-template-columns: minmax(0, 1fr);
      gap: ${t.spacing[700]};
    }
    ${mobile} {
      gap: ${t.spacing[550]};
    }
  `}
`;

export const Hero = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    gap: ${t.spacing[700]};

    h1 {
      ${t.text.displayStrong}
      margin: 0;
      color: ${t.colors.core.glyph.primary};
      white-space: pre-line;
    }
    p {
      ${t.text.bodyRegular}
      margin: ${t.spacing[400]} 0 0;
      color: ${t.colors.core.glyph.secondary};
    }
    > div:last-child {
      display: flex;
      flex-wrap: wrap;
      gap: ${t.spacing[300]};
    }
    ${mobile} {
      gap: ${t.spacing[400]};
      padding-top: ${t.spacing[400]};

      h1 {
        margin-top: ${t.spacing[400]};
      }
      > div:last-child {
        gap: ${t.spacing[200]};
      }
      > div:last-child > a {
        padding: ${t.spacing[300]} ${t.spacing[400]};
        font-size: ${t.font.size.callout};
        line-height: ${t.font.lineHeight.callout};
        letter-spacing: ${t.font.letterSpacing.callout};
      }
    }
  `}
`;
