/* 질문과 건의 */
import { Link } from 'react-router';
import styled, { css } from 'styled-components';
import { IconSvg, textButtonStyles } from '../../dimi-ui-kit/index.ts';
import { Card } from '../../components/ui/index.ts';
import { mobile } from '../../lib/useMobile.ts';

/** 질의 목록 카드: 안쪽 28 */
export const ListCard = styled(Card)`
  ${({ theme: t }) => css`
    display: grid;
    gap: ${t.spacing[400]};
    padding: ${t.spacing[600]};

    @media (max-width: 600px) {
      padding: ${t.spacing[400]};
    }
  `}
`;

export const Tools = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[400]};
`;

/** 질의 한 줄. 펼치면 내용까지 테두리로 묶는다. */
export const Item = styled.li<{ $open: boolean; $selected: boolean }>`
  ${({ theme: t, $open, $selected }) => css`
    border-bottom: 1px solid ${t.colors.core.outline};

    &:last-child {
      border-bottom: 0;
    }
    ${
      ($open || $selected) &&
      css`
        &,
        &:last-child {
          border: 1px solid ${t.colors.core.outline};
          border-radius: ${t.radius.l};
          overflow: hidden;
        }
        ${$selected && `background: ${t.colors.background.secondary};`}
      `
    }
  `}
`;

export const Row = styled.div`
  ${({ theme: t }) => css`
    position: relative;
    display: flex;
    align-items: center;
    gap: ${t.spacing[400]};
    padding: ${t.spacing[400]} ${t.spacing[500]};

    @media (max-width: 600px) {
      padding-inline: ${t.spacing[300]};
    }
    h3 {
      ${t.text.bodyStrong}
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: ${t.spacing[100]} ${t.spacing[200]};
      margin: 0;
      color: ${t.colors.core.glyph.primary};
    }
    > div {
      display: grid;
      flex: 1;
      gap: ${t.spacing[50]};
      min-width: 0;
    }
    > time {
      ${t.text.footnoteRegular}
      flex: none;
      color: ${t.colors.core.glyph.secondary};
    }
    > ${IconSvg} {
      color: ${t.colors.core.glyph.quaternary};
    }
  `}
`;

export const Detail = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    gap: ${t.spacing[500]};
    padding: ${t.spacing[550]} ${t.spacing[500]};
    border-top: 1px solid ${t.colors.core.outline};
    background: ${t.colors.background.secondary};

    @media (max-width: 600px) {
      padding: ${t.spacing[400]} ${t.spacing[300]};
    }
  `}
`;

/** 질의 원문과 답변 */
export const Bubble = styled.div<{ $tinted: boolean }>`
  ${({ theme: t, $tinted }) => css`
    display: flex;
    gap: ${t.spacing[300]};
    padding: ${t.spacing[400]};
    border: 1px solid ${t.colors.core.outline};
    border-radius: ${t.radius.l};
    background: ${
      $tinted ? t.colors.background.secondary : t.colors.background.primary
    };

    > div {
      display: grid;
      flex: 1;
      gap: ${t.spacing[50]};
      min-width: 0;
    }
    span {
      ${t.text.footnoteRegular}
      color: ${t.colors.core.glyph.secondary};
    }
    p {
      ${t.text.calloutRegular}
      margin: 0;
      color: ${t.colors.core.glyph.primary};
      overflow-wrap: anywhere;
      white-space: pre-wrap;
    }
  `}
`;

/** 모바일 목록의 번호·작성자·부서와 공감 */
export const MobileMeta = styled.span`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[200]};
`;

/** 모바일 상세의 글: 테두리 없이 아바타 옆에 쓴다 */
export const Message = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    gap: ${t.spacing[300]};

    > div {
      display: grid;
      flex: 1;
      align-content: start;
      gap: ${t.spacing[50]};
      min-width: 0;
    }
    > div > span {
      ${t.text.footnoteRegular}
      color: ${t.colors.core.glyph.secondary};
    }
    p {
      ${t.text.calloutRegular}
      margin: 0;
      color: ${t.colors.core.glyph.primary};
      overflow-wrap: anywhere;
      white-space: pre-wrap;
    }
  `}
`;

/** 모바일의 글자 + 토글 한 줄 */
export const ToggleRow = styled.label`
  ${({ theme: t }) => css`
    ${t.text.calloutStrong}
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: ${t.colors.core.glyph.primary};
  `}
`;

export const Foot = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${t.spacing[400]};

    > :first-child {
      margin-right: auto;
    }
  `}
`;

export const ActivityLink = styled(Link)`
  ${({ theme }) => textButtonStyles(theme, { size: 'medium', theme: 'accent' })}
`;

/** 오른쪽 카드: 새 질의 작성, 질의 처리. 안쪽 28, 묶음 사이 24 */
export const SideCard = styled(ListCard)`
  gap: ${({ theme }) => theme.spacing[550]};
  scroll-margin-top: 112px;

  ${mobile} {
    gap: ${({ theme }) => theme.spacing[500]};
  }
`;

export const Divider = styled.hr`
  width: 100%;
  margin: 0;
  border: 0;
  border-top: 1px solid ${({ theme }) => theme.colors.core.line};
`;

/** 익명으로 제출: 글 + 토글 */
export const AnonymousBox = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    align-items: center;
    gap: ${t.spacing[300]};
    padding: ${t.spacing[400]};
    border: 1px solid ${t.colors.core.outline};
    border-radius: ${t.radius.l};

    > div {
      display: grid;
      flex: 1;
    }
    strong {
      ${t.text.calloutStrong}
      color: ${t.colors.core.glyph.primary};
    }
  `}
`;
