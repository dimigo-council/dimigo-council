/* 모바일 화면의 상단 바(Figma NavigationBar)와 하단 탭 바(Figma BottomTabBar) */
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import styled, { css } from 'styled-components';
import {
  Icon,
  IconButton,
  interactive,
  type KitIcon,
} from '../dimi-ui-kit/index.ts';
import {
  iconArrowBackIos,
  iconArticle,
  iconArticleFill,
  iconAssignment,
  iconAssignmentFill,
  iconCampaign,
  iconCampaignFill,
  iconChatBubble,
  iconChatBubbleFill,
  iconFormatListBulleted,
  iconForum,
  iconForumFill,
  iconHome,
  iconHomeFill,
  iconSearch,
} from '../dimi-ui-kit/icons';
import { NotificationLink } from '../features/notifications/NotificationBell.tsx';
import { BrandSymbol } from './BrandMark.tsx';
import type { Mode } from './mode.ts';
import { useNext, withNext } from './next.ts';

/* ---------- 어느 화면인지 ---------- */

const councilTabs: [string, string, KitIcon, KitIcon][] = [
  ['/work', '홈', iconHome, iconHomeFill],
  ['/work/activities', '활동', iconCampaign, iconCampaignFill],
  ['/work/tasks', '업무', iconAssignment, iconAssignmentFill],
  ['/work/chat', '채팅', iconChatBubble, iconChatBubbleFill],
  ['/work/more', '전체', iconFormatListBulleted, iconFormatListBulleted],
];
const visitorTabs: typeof councilTabs = [
  ['/', '홈', iconHome, iconHomeFill],
  ['/activities', '활동', iconCampaign, iconCampaignFill],
  ['/surveys', '설문', iconArticle, iconArticleFill],
  ['/inquiries', '질의', iconForum, iconForumFill],
  ['/more', '전체', iconFormatListBulleted, iconFormatListBulleted],
];
const tabsOf = (mode: Mode) => (mode === 'council' ? councilTabs : visitorTabs);

/** 탭으로 여는 첫 화면인지. 나머지는 모두 뒤로 버튼이 있는 안쪽 화면이다. */
export const isTabScreen = (pathname: string, mode: Mode) =>
  tabsOf(mode).some(([to]) => to === pathname);

/** 방문 기록 없이 바로 연 화면에서 뒤로 버튼이 가는 곳 */
function parentOf(pathname: string, mode: Mode, signedIn: boolean) {
  const base = mode === 'council' ? '/work' : '';
  if (/^\/(login|signup)\/code$/.test(pathname))
    return pathname.replace('/code', '');
  if (!signedIn) return '/landing';
  const inner = pathname.startsWith('/work')
    ? pathname.slice('/work'.length)
    : pathname;
  const [, first, ...rest] = inner.split('/');
  if (rest.length === 0 || first === 'settings') return `${base}/more`;
  return inner.endsWith('/edit') || inner.endsWith('/results')
    ? `${base}/${first}${first === 'activities' ? `/${rest[0]}` : ''}`
    : `${base}/${first}`;
}

/* ---------- 상단 바 ---------- */

const Bar = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    align-items: center;
    gap: ${t.spacing[300]};
    box-sizing: border-box;
    min-height: 66px;
    padding: ${t.spacing[400]};
  `}
`;

/** 아이콘 24 사이가 24라서 누르는 곳은 48씩이다. */
export const touchTarget = css`
  button,
  a {
    position: relative;

    &::before {
      content: '';
      position: absolute;
      inset: -12px;
    }
  }
`;

const Actions = styled.div`
  ${({ theme: t }) => css`
    ${touchTarget}
    display: flex;
    align-items: center;
    gap: ${t.spacing[550]};
    margin-left: auto;

    > span {
      display: contents;
    }
  `}
`;

const Home = styled(Link)`
  display: inline-flex;
`;

const IconLink = styled(Link)`
  ${({ theme: t }) => css`
    ${interactive(t, { inset: '-2px', radius: 's' })}
    display: inline-flex;
    color: ${t.colors.core.glyph.primary};
  `}
`;

export function MobileNavigationBar({
  mode,
  signedIn,
  onBack,
  setSlot,
}: {
  mode: Mode;
  signedIn: boolean;
  /** 화면이 정한 뒤로 가기 (주소가 같은 안쪽 화면) */
  onBack: (() => void) | null;
  setSlot: (slot: HTMLElement | null) => void;
}) {
  const { pathname, key } = useLocation();
  const next = useNext();
  const navigate = useNavigate();
  const base = mode === 'council' ? '/work' : '';
  const tab = !onBack && signedIn && isTabScreen(pathname, mode);
  const goBack = () => {
    if (onBack) onBack();
    else if (key !== 'default') void navigate(-1);
    else
      void navigate(withNext(parentOf(pathname, mode, signedIn), next), {
        replace: true,
      });
  };
  // 전체에서 여는 목록 화면에는 검색만 있다.
  const searchable =
    !onBack && /^\/work\/(surveys|inquiries|calendar)$/.test(pathname);
  return (
    <Bar>
      {!tab && (
        <IconButton
          theme="plain"
          icon={iconArrowBackIos}
          label="뒤로"
          onClick={goBack}
        />
      )}
      <Home to={signedIn ? base || '/' : '/landing'}>
        <BrandSymbol label="학생자치회 홈" />
      </Home>
      <Actions>
        <span ref={setSlot} />
        {(tab || searchable) && (
          <IconLink to={`${base}/search`} aria-label="검색">
            <Icon icon={iconSearch} size={24} />
          </IconLink>
        )}
        {tab && <NotificationLink to={`${base}/notifications`} />}
      </Actions>
    </Bar>
  );
}

/* ---------- 하단 탭 바 ---------- */

const Tabs = styled.nav`
  ${({ theme: t }) => css`
    position: sticky;
    bottom: 0;
    z-index: 4;
    display: flex;
    padding: ${t.spacing[200]} ${t.spacing[200]}
      max(${t.spacing[200]}, env(safe-area-inset-bottom));
    border-top: 1px solid ${t.colors.core.line};
    background: ${t.colors.background.primary};
  `}
`;

const Tab = styled(NavLink)`
  ${({ theme: t }) => css`
    ${interactive(t, { radius: 'm' })}
    ${t.text.captionRegular}
    display: grid;
    flex: 1;
    justify-items: center;
    gap: ${t.spacing[50]};
    color: ${t.colors.core.glyph.secondary};
    text-decoration: none;

    &[aria-current='page'] {
      ${t.text.captionStrong}
      color: ${t.colors.core.glyph.accent};
    }
  `}
`;

export function BottomTabBar({ mode }: { mode: Mode }) {
  return (
    <Tabs aria-label="주요 메뉴" data-tab-bar>
      {tabsOf(mode).map(([to, label, icon, filled]) => (
        <Tab key={to} to={to} end>
          {({ isActive }) => (
            <>
              <Icon icon={isActive ? filled : icon} size={24} />
              {label}
            </>
          )}
        </Tab>
      ))}
    </Tabs>
  );
}
