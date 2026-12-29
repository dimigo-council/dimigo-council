import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  ScrollRestoration,
  useLocation,
  useNavigation,
} from 'react-router';
import styled, { css } from 'styled-components';
import {
  ButtonLink,
  NavContext,
  ToastProvider,
} from '../components/ui/index.ts';
import { Icon, interactive, textButtonStyles } from '../dimi-ui-kit/index.ts';
import { iconSearch } from '../dimi-ui-kit/icons';
import { NotificationBell } from '../features/notifications/NotificationBell.tsx';
import { useRealtime } from '../lib/realtime.ts';
import { mobile, useMobile } from '../lib/useMobile.ts';
import { BrandLogo } from './BrandMark.tsx';
import {
  BottomTabBar,
  isTabScreen,
  MobileNavigationBar,
} from './MobileShell.tsx';
import { savedMode, saveMode, type Mode } from './mode.ts';
import { useNext, withNext } from './next.ts';
import { ProfileMenu } from './ProfileMenu.tsx';
import { useOptionalSession, useSession } from './session.ts';
import { contentColumn, koreanWrap, SkipLink } from './shell.ts';
import { SiteFooter } from './SiteFooter.tsx';

interface NavItem {
  to: string;
  label: string;
  /** 하위 경로에서도 현재 메뉴로 표시하지 않는다 (홈) */
  end?: boolean;
}

/** HED-02. 방문자 메뉴는 로그인하지 않은 사람에게도 보이고, 누르면 로그인으로 간다. */
const visitorNav: NavItem[] = [
  { to: '/', label: '홈', end: true },
  { to: '/activities', label: '활동' },
  { to: '/surveys', label: '설문' },
  { to: '/inquiries', label: '질문과 건의' },
  { to: '/records', label: '활동 기록' },
];

const councilNav: NavItem[] = [
  { to: '/work', label: '홈', end: true },
  { to: '/work/activities', label: '활동' },
  { to: '/work/tasks', label: '업무' },
  { to: '/work/surveys', label: '설문' },
  { to: '/work/inquiries', label: '질문과 건의' },
  { to: '/work/records', label: '활동 기록' },
  { to: '/work/chat', label: '채팅' },
  { to: '/work/calendar', label: '일정' },
];

const narrow = '@media (max-width: 860px)';
/** 로고·메뉴·동작이 한 줄에 들어가지 않으면 메뉴를 다음 줄로 내린다. */
const gnbWrap = '@media (max-width: 1180px)';

const Shell = styled.div<{ $plain: boolean }>`
  ${koreanWrap}
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  background: ${({ theme }) => theme.colors.background.secondary};

  ${mobile} {
    ${({ theme, $plain }) =>
      $plain && `background: ${theme.colors.background.primary};`}
  }
`;

const Gnb = styled.header`
  ${({ theme: t }) => css`
    position: sticky;
    top: 0;
    z-index: 5;
    border-bottom: 1px solid ${t.colors.core.outline};
    background: ${t.colors.background.primary};

    @media print {
      display: none;
    }
    ${mobile} {
      padding-top: env(safe-area-inset-top);
      border-bottom: 0;
    }
  `}
`;

const GnbInner = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[800]};
  min-height: 72px;
  padding-inline: ${({ theme }) => theme.spacing[800]};

  ${gnbWrap} {
    flex-wrap: wrap;
    gap: 4px 16px;
    padding: 8px 16px 0;
  }
`;

const Brand = styled(Link)`
  display: inline-flex;
  flex: none;

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.core.status.accent};
    outline-offset: 4px;
  }
  ${narrow} {
    /* 동작 버튼 옆에 남는 폭만큼 줄어들고, 160px도 안 남으면 버튼이 다음 줄로 내려간다. */
    flex: 1 1 160px;
    min-width: 0;
    max-width: 328px;
  }
`;

const GnbNav = styled.nav`
  display: flex;
  align-items: center;
  align-self: stretch;
  gap: ${({ theme }) => theme.spacing[700]};
  /* 메뉴의 Interaction 영역은 글자보다 4px 넓다 */
  margin-inline: -4px;
  padding-inline: 4px;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
  ${gnbWrap} {
    order: 2;
    flex-basis: 100%;
    min-height: 48px;
  }
`;

const GnbLink = styled(NavLink)`
  ${({ theme: t }) => css`
    ${textButtonStyles(t, { size: 'large' })}
    flex: none;

    &[aria-current='page'] {
      color: ${t.colors.core.glyph.accent};
    }
  `}
`;

const GnbActions = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    align-items: center;
    flex: none;
    gap: ${t.spacing[400]};
    margin-left: auto;

    ${gnbWrap} {
      order: 1;
    }
  `}
`;

const GnbSeparator = styled.span`
  width: 1px;
  height: 24px;
  background: ${({ theme }) => theme.colors.core.outline};
`;

/** Figma TopNav의 검색·알림 */
const GnbIcons = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[200]};
`;

const SearchLink = styled(NavLink)`
  ${({ theme: t }) => css`
    ${interactive(t, { inset: '-2px', radius: 's' })}
    display: inline-flex;
    color: ${t.colors.core.glyph.primary};
  `}
`;

/** 다음 화면을 불러오는 동안 GNB 아래에 보이는 막대 */
const LoadingBar = styled.div`
  ${({ theme: t }) => css`
    position: absolute;
    right: 0;
    bottom: -1px;
    left: 0;
    height: 2px;
    overflow: hidden;

    &::after {
      content: '';
      position: absolute;
      inset: 0;
      width: 40%;
      background: ${t.colors.core.status.accent};
      animation: gnb-loading 1s ease-in-out infinite;
    }
    @keyframes gnb-loading {
      from {
        transform: translateX(-100%);
      }
      to {
        transform: translateX(250%);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      &::after {
        width: 100%;
        animation: none;
        opacity: 0.5;
      }
    }
  `}
`;

/** Figma Body: 위 40, 아래 80, 자식 사이 24 */
const Main = styled.main`
  ${contentColumn}
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[550]};
  flex: 1;
  /* 상단 메뉴(72)와 그 아래 선을 뺀 화면을 채워, 푸터는 늘 스크롤해야 보인다. */
  box-sizing: border-box;
  min-height: calc(100dvh - 73px);
  padding-block: ${({ theme }) => `${theme.spacing[800]} ${theme.spacing[1000]}`};

  ${narrow} {
    padding-block: ${({ theme }) => `${theme.spacing[600]} ${theme.spacing[850]}`};
  }
  /* Figma 모바일 Body: 안쪽 16, 자식 사이 16. 아래에 떠 있는 것이 마지막 내용을 가리지 않게 비운다. */
  ${mobile} {
    width: 100%;
    min-height: 0;
    gap: ${({ theme }) => theme.spacing[400]};
    padding: ${({ theme }) => theme.spacing[400]};

    &:has([data-floating]) {
      padding-bottom: ${({ theme }) => theme.spacing[1000]};
    }
    &:has([data-action-bar]) {
      padding-bottom: calc(97px + env(safe-area-inset-bottom));
    }
    &:has([data-action-bar='column']) {
      padding-bottom: calc(161px + env(safe-area-inset-bottom));
    }
  }
  @media print {
    min-height: 0;
  }
`;

/** 상단 메뉴 + 본문 + 푸터 */
function Layout({ mode, signedIn }: { mode: Mode; signedIn: boolean }) {
  const council = mode === 'council';
  const home = council ? '/work' : signedIn ? '/' : '/landing';
  const loading = useNavigation().state === 'loading';

  useEffect(() => {
    if (signedIn) saveMode(mode);
  }, [mode, signedIn]);

  // 좁은 화면에서는 메뉴가 옆으로 밀려 있어, 현재 메뉴가 보이게 옮긴다.
  const navRef = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const next = useNext();
  const isMobile = useMobile();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [back, setBackState] = useState<{ go: () => void } | null>(null);
  const nav = useMemo(
    () => ({
      slot,
      setBack: (go: (() => void) | null) => setBackState(go && { go }),
    }),
    [slot],
  );
  const landing = pathname === '/landing';
  const plain = /^\/(login|signup|google|terms|privacy)/.test(pathname);
  useEffect(() => {
    const nav = navRef.current;
    const current = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !current) return;
    const box = nav.getBoundingClientRect();
    const item = current.getBoundingClientRect();
    nav.scrollLeft += item.left + item.width / 2 - box.left - box.width / 2;
  }, [pathname]);

  const page = (
    <ToastProvider>
      <Shell $plain={plain}>
        <SkipLink href="#main">본문으로 건너뛰기</SkipLink>
        {!(isMobile && landing) && (
          <Gnb>
            {isMobile ? (
              <MobileNavigationBar
                mode={mode}
                signedIn={signedIn}
                onBack={back && back.go}
                setSlot={setSlot}
              />
            ) : (
              <GnbInner>
                <Brand to={home}>
                  <BrandLogo label="한국디지털미디어고등학교 학생자치회 홈" />
                </Brand>
                <GnbNav ref={navRef} aria-label="주요 메뉴">
                  {(council ? councilNav : visitorNav).map((item) => (
                    <GnbLink key={item.to} to={item.to} end={item.end}>
                      {item.label}
                    </GnbLink>
                  ))}
                </GnbNav>
                <GnbActions>
                  {signedIn ? (
                    <>
                      <GnbIcons>
                        <SearchLink
                          to={council ? '/work/search' : '/search'}
                          aria-label="검색"
                        >
                          <Icon icon={iconSearch} size={24} />
                        </SearchLink>
                        <NotificationBell mode={mode} />
                      </GnbIcons>
                      <GnbSeparator aria-hidden="true" />
                      <ProfileMenu mode={mode} />
                    </>
                  ) : (
                    <>
                      <ButtonLink to={withNext('/login', next)}>
                        로그인
                      </ButtonLink>
                      <ButtonLink
                        theme="accent"
                        variant="primary"
                        to={withNext('/signup', next)}
                      >
                        회원가입
                      </ButtonLink>
                    </>
                  )}
                </GnbActions>
              </GnbInner>
            )}
            {loading && (
              <LoadingBar role="progressbar" aria-label="불러오는 중" />
            )}
          </Gnb>
        )}

        <Main id="main" tabIndex={-1} aria-busy={loading}>
          <Outlet />
        </Main>

        {isMobile ? (
          signedIn &&
          !back &&
          isTabScreen(pathname, mode) && <BottomTabBar mode={mode} />
        ) : (
          <SiteFooter />
        )}
      </Shell>
      {/* 주소로 바로 연 화면은 키가 모두 'default'라서, 다른 화면의 위치를 쓰지 않게 주소로 나눈다. */}
      <ScrollRestoration
        getKey={({ key, pathname }) => (key === 'default' ? pathname : key)}
      />
    </ToastProvider>
  );
  return <NavContext.Provider value={nav}>{page}</NavContext.Provider>;
}

/** 로그인하지 않아도 볼 수 있는 화면. 로그인했으면 쓰던 모드의 메뉴를 보여준다. */
export function PublicLayout() {
  const session = useOptionalSession();
  const signedIn = session?.onboarded ?? false;
  return (
    <Layout
      signedIn={signedIn}
      mode={signedIn && session?.isCouncil ? savedMode() : 'visitor'}
    />
  );
}

export function VisitorLayout() {
  return <Layout signedIn mode="visitor" />;
}

/** 쓰는 도중 학생회 권한이 회수되면 방문자 모드의 홈으로 보낸다. */
export function CouncilLayout() {
  const session = useOptionalSession();
  // 듣는 화면이 없어도 연결해 둬야 권한이 회수된 것을 바로 안다.
  useRealtime(() => {});
  if (session && !session.isCouncil) return <Navigate to="/" replace />;
  return <Layout signedIn mode="council" />;
}

/** 유저 목록 관리: 이 화면을 열어도 현재 모드는 바뀌지 않는다. */
export function CurrentModeLayout() {
  const { isCouncil } = useSession();
  return <Layout signedIn mode={isCouncil ? savedMode() : 'visitor'} />;
}
