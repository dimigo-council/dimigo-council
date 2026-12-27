/* 모바일 화면(Figma 모바일)에만 있는 조각: 상단 바에 넣는 동작, 하단 버튼 줄, 떠 있는 추가 버튼, 메뉴 시트 */
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import styled, { css } from 'styled-components';
import {
  Icon,
  IconButton,
  interactive,
  resetButton,
  type KitIcon,
} from '../../dimi-ui-kit/index.ts';
import { iconAdd, iconMore } from '../../dimi-ui-kit/icons';
import { mobile, useMobile } from '../../lib/useMobile.ts';
import { Dialog } from './Dialog.tsx';

/* ---------- 상단 바 ---------- */

export interface NavControls {
  /** 상단 바 오른쪽 자리. 상단 바가 없으면(PC) null */
  slot: HTMLElement | null;
  setBack: (back: (() => void) | null) => void;
}
export const NavContext = createContext<NavControls>({
  slot: null,
  setBack: () => undefined,
});

/** 상단 바 오른쪽의 동작. 모바일에서만 보인다. */
export function NavActions({ children }: { children: ReactNode }) {
  const { slot } = useContext(NavContext);
  return slot && createPortal(children, slot);
}

/** 주소는 같지만 한 단계 안쪽인 화면. 뒤로 버튼이 onBack을 부르고 탭 바는 숨는다. */
export function NavPage({ onBack }: { onBack: () => void }) {
  const { setBack } = useContext(NavContext);
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  useLayoutEffect(() => {
    setBack(() => latest.current());
    return () => setBack(null);
  }, [setBack]);
  return null;
}

/* ---------- 하단 버튼 줄 ---------- */

/** 모바일에서는 화면 아래에 붙는 주요 동작. 넓은 화면에서는 보통의 버튼 줄이다. */
export const ActionBar = styled.div.attrs<{
  $column?: boolean;
  /** 넓은 화면에서 버튼의 최소 폭을 두지 않는다 */
  $plain?: boolean;
}>(
  ({ $column }) =>
    ({ 'data-action-bar': $column ? 'column' : 'row' }) as object,
)`
  ${({ theme: t, $column, $plain }) => css`
    display: flex;
    flex-wrap: wrap;
    gap: ${$plain ? t.spacing[200] : t.spacing[300]};

    ${
      !$plain &&
      css`
        > * {
          min-width: 120px;
        }
        > :last-child {
          min-width: 160px;
        }
      `
    }

    ${mobile} {
      position: fixed;
      right: 0;
      bottom: 0;
      left: 0;
      z-index: 4;
      flex-direction: ${$column ? 'column' : 'row'};
      flex-wrap: nowrap;
      gap: ${t.spacing[200]};
      padding: ${t.spacing[300]} ${t.spacing[400]}
        max(${t.spacing[300]}, env(safe-area-inset-bottom));
      border-top: 1px solid ${t.colors.core.line};
      background: ${t.colors.background.primary};

      > button,
      > a,
      > :last-child {
        flex: 1 1 0;
        justify-content: center;
        min-width: 0;
        padding: ${t.spacing[400]} ${t.spacing[300]};
        font-size: ${t.font.size.body};
        line-height: ${t.font.lineHeight.body};
        letter-spacing: ${t.font.letterSpacing.body};
      }
      > p {
        text-align: center;
      }
    }
  `}
`;

/* ---------- 떠 있는 추가 버튼 (Figma FloatingButton) ---------- */

const floatingStyles = css`
  ${({ theme: t }) => css`
    ${interactive(t)}
    ${resetButton}
    position: fixed;
    right: ${t.spacing[400]};
    bottom: calc(${t.spacing[550]} + env(safe-area-inset-bottom));
    z-index: 4;
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
    border-radius: ${t.radius.circle};
    background: ${t.colors.core.status.accent};
    box-shadow: ${t.shadow.floating};
    color: ${t.colors.core.onColor.primary};

    /* 탭 바가 있으면 그 위에 뜬다. */
    main:has(+ [data-tab-bar]) & {
      bottom: calc(82px + env(safe-area-inset-bottom));
    }
  `}
`;
const FloatingLink = styled(Link)`
  ${floatingStyles}
`;
const FloatingRoot = styled.button`
  ${floatingStyles}
`;

/** 목록에 새 항목을 더하는 버튼. 모바일에서만 보인다. */
export function FloatingButton({
  label,
  to,
  onClick,
}: {
  label: string;
  to?: string;
  onClick?: () => void;
}) {
  if (!useMobile()) return null;
  const icon = <Icon icon={iconAdd} size={24} />;
  return to ? (
    <FloatingLink to={to} aria-label={label} data-floating>
      {icon}
    </FloatingLink>
  ) : (
    <FloatingRoot
      type="button"
      aria-label={label}
      data-floating
      onClick={onClick}
    >
      {icon}
    </FloatingRoot>
  );
}

/* ---------- 메뉴 시트 ---------- */

const SheetButton = styled.button<{ $danger?: boolean }>`
  ${({ theme: t, $danger }) => css`
    ${interactive(t, { inset: '0 -8px', radius: 'm' })}
    ${resetButton}
    ${t.text.bodyRegular}
    display: flex;
    align-items: center;
    gap: ${t.spacing[300]};
    width: 100%;
    min-height: 48px;
    color: ${$danger ? t.colors.core.glyph.negative : t.colors.core.glyph.primary};
  `}
`;

export interface SheetItem {
  icon: KitIcon;
  label: string;
  onClick: () => void;
  danger?: boolean;
}

/** 아래에서 올라오는 메뉴 */
export function SheetMenu({
  title,
  items,
  onClose,
}: {
  title?: string;
  items: SheetItem[];
  onClose: () => void;
}) {
  return (
    <Dialog title={title ?? '메뉴'} hideTitle footer={null} onClose={onClose}>
      <div>
        {items.map((item) => (
          <SheetButton
            key={item.label}
            type="button"
            $danger={item.danger}
            onClick={() => {
              onClose();
              item.onClick();
            }}
          >
            <Icon icon={item.icon} size={20} />
            {item.label}
          </SheetButton>
        ))}
      </div>
    </Dialog>
  );
}

/** 상단 바의 더 보기 버튼과 메뉴 */
export function NavMenu({
  title,
  items,
}: {
  title?: string;
  items: SheetItem[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <NavActions>
        <IconButton
          theme="plain"
          icon={iconMore}
          label="더 보기"
          onClick={() => setOpen(true)}
        />
      </NavActions>
      {open && (
        <SheetMenu title={title} items={items} onClose={() => setOpen(false)} />
      )}
    </>
  );
}
