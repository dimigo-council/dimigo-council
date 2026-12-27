/* 활동·업무의 상세 화면과 작성 화면 */
import styled, { css } from 'styled-components';
import { Card } from '../../components/ui/index.ts';
import { mobile } from '../../lib/useMobile.ts';

/** 상세 화면 맨 위 카드: 왼쪽 정보, 오른쪽 버튼 */
export const HeadCard = styled(Card).attrs({ $wide: true })`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[400]};
`;

export const HeadMain = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    flex: 1 1 480px;
    gap: ${t.spacing[300]};
    min-width: 0;

    ${mobile} {
      flex-basis: 100%;
      gap: ${t.spacing[200]};
    }
    > h1 {
      ${t.text.titleStrong}
      margin: 0;
      color: ${t.colors.core.glyph.primary};
    }
    > p {
      ${t.text.bodyRegular}
      margin: 0;
      color: ${t.colors.core.glyph.secondary};
      white-space: pre-wrap;
    }
  `}
`;

/** 상세 화면 맨 위 카드의 버튼. 모바일에서는 카드 폭을 나누어 쓴다. */
export const HeadButtons = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[200]};

  ${mobile} {
    flex-wrap: nowrap;
    gap: ${({ theme }) => theme.spacing[200]};
    width: 100%;

    > button,
    > a {
      flex: 1 1 0;
      min-width: 0;
    }
  }
`;

/** 상태 배지 옆 번호 */
export const Badges = styled.div`
  ${({ theme: t }) => css`
    ${t.text.footnoteRegular}
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${t.spacing[200]};
    color: ${t.colors.core.glyph.secondary};

    ${mobile} {
      gap: ${t.spacing[100]};
    }
    a {
      color: inherit;
    }
  `}
`;

/** 아이콘이 붙은 정보 줄: 담당 부서, 담당자, 날짜 */
export const Meta = styled.ul`
  ${({ theme: t }) => css`
    ${t.text.calloutRegular}
    display: flex;
    flex-wrap: wrap;
    gap: ${t.spacing[200]} ${t.spacing[550]};
    margin: 0;
    padding: 0;
    color: ${t.colors.core.glyph.secondary};
    list-style: none;

    li {
      display: inline-flex;
      align-items: center;
      gap: ${t.spacing[150]};
    }
  `}
`;

/** 작성 화면: 내용 카드 + 설정 카드(416) */
export const FormGrid = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    grid-template-columns: minmax(0, 1fr) 416px;
    align-items: start;
    gap: ${t.spacing[550]};

    @media (max-width: 960px) {
      grid-template-columns: minmax(0, 1fr);
    }
    ${mobile} {
      gap: ${t.spacing[400]};
    }
  `}
`;

/** 입력칸을 쌓는 카드 */
export const FormCard = styled(Card).attrs({ $wide: true })`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${({ theme }) => theme.spacing[500]};
`;

export const Form = styled.form`
  display: grid;
  gap: ${({ theme }) => theme.spacing[550]};
  min-width: 0;

  ${mobile} {
    gap: ${({ theme }) => theme.spacing[400]};
  }
`;

/** 작성 화면 아래 버튼 줄 */
export const FormButtons = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    flex-wrap: wrap;
    gap: ${t.spacing[300]};

    > * {
      min-width: 120px;
    }
    > :last-child {
      min-width: 160px;
    }
  `}
`;

/** 수정 화면 아래 버튼 줄: 왼쪽 삭제, 오른쪽 취소·저장 */
export const EditButtons = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[200]};

  ${mobile} {
    > button {
      width: 100%;
    }
  }
`;

/* ---------- 활동 계획서 ---------- */

export const PlanList = styled.dl`
  ${({ theme: t }) => css`
    ${t.text.calloutRegular}
    display: grid;
    grid-template-columns: 64px minmax(0, 1fr);
    margin: 0;
    color: ${t.colors.core.glyph.primary};
    overflow-wrap: anywhere;

    dt,
    dd {
      margin: 0;
      padding: ${t.spacing[300]} 0;
      border-top: 1px solid ${t.colors.core.outline};
    }
    dt {
      ${t.text.footnoteRegular}
      color: ${t.colors.core.glyph.secondary};
    }
    dd {
      padding-left: ${t.spacing[400]};
      white-space: pre-wrap;
    }
    ul {
      display: grid;
      gap: ${t.spacing[200]};
      margin: 0;
      padding: 0;
      list-style: none;
    }
    strong {
      ${t.text.calloutStrong}
      display: block;
    }
    small {
      ${t.text.footnoteRegular}
      color: ${t.colors.core.glyph.secondary};
    }
  `}
`;
