import type { ReactNode } from 'react';
import styled, { css } from 'styled-components';
import { Icon, type KitIcon } from '../../dimi-ui-kit/index.ts';

const Root = styled.div<{ $compact: boolean }>`
  ${({ theme: t, $compact }) => css`
    display: grid;
    justify-items: center;
    gap: ${t.spacing[400]};
    padding: ${$compact ? t.spacing[550] : t.spacing[850]} ${t.spacing[400]};
    color: ${t.colors.core.glyph.secondary};
    text-align: center;

    > div {
      display: grid;
      gap: ${t.spacing[50]};
    }
    strong {
      ${t.text.headlineStrong}
      color: ${t.colors.core.glyph.primary};
    }
    p {
      ${t.text.bodyRegular}
      margin: 0;
    }
    strong + p {
      ${t.text.calloutRegular}
    }
  `}
`;

/** 보여줄 것이 없을 때의 안내. 카드 안에서는 compact. */
export function EmptyState({
  icon,
  title,
  children,
  action,
  compact = false,
}: {
  icon?: KitIcon;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <Root $compact={compact}>
      {icon && <Icon icon={icon} size={32} />}
      <div>
        {title && <strong>{title}</strong>}
        {children && <p>{children}</p>}
      </div>
      {action}
    </Root>
  );
}
