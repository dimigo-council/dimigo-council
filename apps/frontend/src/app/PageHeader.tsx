import type { ReactNode } from 'react';
import styled, { css } from 'styled-components';

/* 화면 제목 */
const Root = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[400]};

  @media (max-width: 600px) {
    flex-direction: column;
    align-items: stretch;
  }
`;

const Text = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[100]};
  min-width: 0;
`;

const Title = styled.h1`
  ${({ theme: t }) => css`
    ${t.text.titleStrong}
    margin: 0;
    color: ${t.colors.core.glyph.primary};
    overflow-wrap: break-word;
    text-wrap: balance;
  `}
`;

const Description = styled.p`
  ${({ theme: t }) => css`
    ${t.text.bodyRegular}
    margin: 0;
    color: ${t.colors.core.glyph.secondary};
    text-wrap: pretty;
  `}
`;

/** 오른쪽 위 동작 줄 */
const PageHeaderActions = styled.div`
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[300]};

  /* 인쇄: 설문 결과처럼 본문만 남긴다 */
  @media print {
    display: none;
  }
`;

export interface PageHeaderProps {
  title: string;
  /** 탭 제목. 없으면 화면 제목과 같다. */
  tabTitle?: string;
  description?: ReactNode;
  /** 오른쪽 위 주요 동작 (질의 작성하기, 활동 등록 등) */
  actions?: ReactNode;
}

/** 브라우저 탭 제목. React 19가 <title>을 문서 head로 올린다. */
export function TabTitle({ children }: { children: string }) {
  return <title>{`${children} | 디미고 학생회`}</title>;
}

/** 화면 제목. 화면에 하나만 둔다. */
export function PageHeader({
  title,
  tabTitle = title,
  description,
  actions,
}: PageHeaderProps) {
  return (
    <Root>
      <TabTitle>{tabTitle}</TabTitle>
      <Text>
        <Title>{title}</Title>
        {description && <Description>{description}</Description>}
      </Text>
      {actions && <PageHeaderActions>{actions}</PageHeaderActions>}
    </Root>
  );
}
