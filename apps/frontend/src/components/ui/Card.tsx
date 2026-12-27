/* 흰 카드, 카드 제목 줄, 카드 오른쪽 위 링크, 공개 범위 배지, 2단 배치 */
import type { ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import styled, { css } from 'styled-components';
import { Badge, Icon, textButtonStyles } from '../../dimi-ui-kit/index.ts';
import {
  iconArrowForwardIos,
  iconGlobe,
  iconLock,
} from '../../dimi-ui-kit/icons';

/** Figma 카드: 안쪽 24. 상세·작성 화면의 본문 카드(`$wide`)는 32. */
export const Card = styled.section<{ $wide?: boolean }>`
  ${({ theme: t, $wide }) => css`
    min-width: 0;
    padding: ${$wide ? t.spacing[700] : t.spacing[550]};
    border: 1px solid ${t.colors.core.outline};
    border-radius: ${t.radius.l};
    background: ${t.colors.background.primary};

    @media (max-width: 600px) {
      padding: ${t.spacing[400]};
    }
  `}
`;

export const CardHead = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: ${t.spacing[300]};
  `}
`;

export const CardTitle = styled.h2`
  ${({ theme: t }) => css`
    ${t.text.headlineStrong}
    margin: 0;
    color: ${t.colors.core.glyph.primary};
  `}
`;

/** 작은 보조 글: 카드 제목 오른쪽(3개 진행 중), 입력칸 아래 안내 등 */
export const Note = styled.p`
  ${({ theme: t }) => css`
    ${t.text.footnoteRegular}
    margin: 0;
    color: ${t.colors.core.glyph.secondary};
  `}
`;

const MoreLinkRoot = styled(Link)<{ $size: 'medium' | 'small' }>`
  ${({ theme: t, $size }) => textButtonStyles(t, { size: $size })}
`;

/** 카드 오른쪽 위 링크: 더보기 >, 업무 보드 > */
export function MoreLink({
  children = '더보기',
  size = 'small',
  ...rest
}: Omit<LinkProps, 'children'> & {
  children?: ReactNode;
  size?: 'medium' | 'small';
}) {
  return (
    <MoreLinkRoot $size={size} {...rest}>
      {children}
      <Icon icon={iconArrowForwardIos} size={size === 'medium' ? 20 : 16} />
    </MoreLinkRoot>
  );
}

/** 공개 범위 배지: 전체 공개는 지구, 학생회·학생회만은 자물쇠 */
export function ScopeBadge({ scope }: { scope: string }) {
  return (
    <Badge leadingIcon={scope === '전체 공개' ? iconGlobe : iconLock}>
      {scope}
    </Badge>
  );
}

/** 본문 + 오른쪽 열. 좁은 화면에서는 한 줄로 쌓인다. */
export const TwoColumn = styled.div<{ $aside?: string }>`
  ${({ theme: t, $aside = '400px' }) => css`
    display: grid;
    grid-template-columns: minmax(0, 1fr) ${$aside};
    align-items: start;
    gap: ${t.spacing[550]};

    @media (max-width: 960px) {
      grid-template-columns: minmax(0, 1fr);
    }
  `}
`;

/** 세로로 쌓기. 기본 간격은 화면 카드 사이와 같은 24. */
export const Stack = styled.div<{ $gap?: 200 | 300 | 400 | 500 | 550 }>`
  display: grid;
  gap: ${({ theme, $gap = 550 }) => theme.spacing[$gap]};
  min-width: 0;
`;

/** 나란히 놓인 입력칸. 좁으면 한 줄에 하나씩. */
export const FieldRow = styled.div<{ $columns: number }>`
  ${({ theme: t, $columns }) => css`
    display: grid;
    grid-template-columns: repeat(${$columns}, minmax(0, 1fr));
    gap: ${t.spacing[500]} ${t.spacing[400]};

    @media (max-width: 720px) {
      grid-template-columns: minmax(0, 1fr);
    }
  `}
`;

/** 버튼 줄. `$end`면 오른쪽으로 모은다. */
export const Buttons = styled.div<{ $end?: boolean }>`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: ${({ $end }) => ($end ? 'flex-end' : 'flex-start')};
  gap: ${({ theme }) => theme.spacing[200]};
`;
