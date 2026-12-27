import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useRevalidator } from 'react-router';
import styled, { css } from 'styled-components';
import type { Mode } from '../../app/mode.ts';
import {
  Banner,
  IconButton,
  interactive,
  resetButton,
  TextButton,
} from '../../dimi-ui-kit/index.ts';
import { iconNotifications } from '../../dimi-ui-kit/icons';
import {
  CardTitle,
  EmptyState,
  FilterChips,
  List,
  usePopover,
  VisuallyHidden,
} from '../../components/ui/index.ts';
import { errorMessage } from '../../lib/api.ts';
import { formatAgo } from '../../lib/date.ts';
import {
  getNotifications,
  markRead,
  notificationPath,
  type Notification,
} from './api.ts';

const PAGE = 20;
/** 새 알림 수를 다시 묻는 간격 */
const POLL_MS = 60_000;

const Root = styled.div`
  position: relative;
  display: inline-flex;
`;

const Panel = styled.section`
  ${({ theme: t }) => css`
    position: absolute;
    top: calc(100% + 16px);
    right: 0;
    z-index: 1;
    box-sizing: border-box;
    width: min(360px, 100vw - 32px);
    max-height: min(560px, 100dvh - 96px);
    border: 1px solid ${t.colors.core.outline};
    border-radius: ${t.radius['2xl']};
    overflow-y: auto;
    background: ${t.colors.background.primary};
    box-shadow: ${t.shadow.floating};

    @media (max-width: 860px) {
      position: fixed;
      top: 64px;
      right: 16px;
    }
  `}
`;

const Head = styled.div`
  ${({ theme: t }) => css`
    position: sticky;
    top: 0;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: ${t.spacing[400]};
    border-bottom: 1px solid ${t.colors.core.line};
    background: ${t.colors.background.primary};
  `}
`;

const Item = styled.button`
  ${({ theme: t }) => css`
    ${interactive(t)}
    ${resetButton}
    display: grid;
    gap: ${t.spacing[50]};
    box-sizing: border-box;
    width: 100%;
    padding: ${t.spacing[400]};
    border-bottom: 1px solid ${t.colors.core.line};
    color: ${t.colors.core.glyph.primary};

    li:last-child > & {
      border-bottom: 0;
    }
    > span {
      ${t.text.footnoteRegular}
      display: flex;
      align-items: center;
      gap: ${t.spacing[200]};
      color: ${t.colors.core.glyph.secondary};
    }
    time {
      margin-left: auto;
    }
    > strong {
      ${t.text.bodyStrong}
      word-break: keep-all;
      overflow-wrap: anywhere;
    }
    &:disabled {
      cursor: default;
    }
  `}
`;

export const Dot = styled.i`
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.components.fill.negative};
`;

const More = styled.div`
  display: flex;
  justify-content: center;
  padding: ${({ theme }) => theme.spacing[400]};
`;

export type Filter = 'all' | 'unread';

/** 읽지 않은 알림의 수 */
function useUnread() {
  const { key } = useLocation();
  const [unread, setUnread] = useState(0);

  // 화면을 옮길 때와 일정한 간격으로 새 알림 수를 받는다.
  useEffect(() => {
    let stale = false;
    const load = () => {
      if (document.hidden) return;
      getNotifications({ pageSize: 1 })
        .then((page) => !stale && setUnread(page.unreadCount))
        // 수를 못 받아도 화면을 쓰는 데 문제가 없다. 다음에 다시 묻는다.
        .catch(() => undefined);
    };
    load();
    const timer = setInterval(load, POLL_MS);
    return () => {
      stale = true;
      clearInterval(timer);
    };
  }, [key]);
  return [unread, setUnread] as const;
}

const bellLabel = (unread: number) =>
  unread > 0 ? `알림, 읽지 않음 ${unread}개` : '알림';

/** 모바일의 종. 누르면 알림 화면으로 간다. */
export function NotificationLink({ to }: { to: string }) {
  const [unread] = useUnread();
  const navigate = useNavigate();
  return (
    <IconButton
      onClick={() => void navigate(to)}
      icon={iconNotifications}
      theme="plain"
      label={bellLabel(unread)}
      badge={unread}
    />
  );
}

/** HED-04, NTF-R1. 헤더의 종을 누르면 알림함이 열린다. */
export function NotificationBell({ mode }: { mode: Mode }) {
  const { ref, open, setOpen } = usePopover<HTMLDivElement>();
  const [unread, setUnread] = useUnread();

  return (
    <Root ref={ref}>
      <IconButton
        icon={iconNotifications}
        theme="plain"
        label={bellLabel(unread)}
        badge={unread}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      />
      {open && (
        <Inbox
          mode={mode}
          onUnread={setUnread}
          onClose={() => setOpen(false)}
        />
      )}
    </Root>
  );
}

/** 알림함의 내용. 헤더의 판과 모바일의 알림 화면이 함께 쓴다. */
export function useInbox(
  mode: Mode,
  onUnread?: (count: number) => void,
  onClose?: () => void,
) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const revalidator = useRevalidator();
  const [filter, setFilter] = useState<Filter>('all');
  const [size, setSize] = useState(PAGE);
  const [page, setPage] = useState<{
    items: Notification[];
    total: number;
  } | null>(null);
  const [error, setError] = useState('');

  /** 보기를 빠르게 바꾸면 늦게 온 앞의 응답은 버린다. */
  const version = useRef(0);
  const load = useCallback(async () => {
    const current = ++version.current;
    try {
      const result = await getNotifications({
        unread: filter === 'unread' || undefined,
        pageSize: size,
      });
      if (current !== version.current) return;
      setPage(result);
      onUnread?.(result.unreadCount);
      setError('');
    } catch (caught) {
      if (current !== version.current) return;
      setError(errorMessage(caught, '알림을 불러오지 못했어요.'));
    }
  }, [filter, size, onUnread]);

  useEffect(() => {
    void load();
  }, [load]);

  const onOpen = (item: Notification) => {
    const path = notificationPath(item, mode);
    if (!item.read) void markRead(item.id).then(load, () => undefined);
    if (!path) return;
    onClose?.();
    void Promise.resolve(navigate(path)).then(() => {
      // 같은 화면 안에서 옮기면 불러 둔 목록을 그대로 쓰므로, 알림이 온 뒤의 내용으로 다시 받는다.
      if (path.split('?')[0] === pathname) void revalidator.revalidate();
    });
  };

  return {
    filter,
    setFilter: (next: Filter) => {
      setFilter(next);
      setSize(PAGE);
    },
    page,
    error,
    onOpen,
    onMore:
      page && page.total > page.items.length && size < 100
        ? () => setSize(Math.min(100, size + PAGE))
        : null,
  };
}

function Inbox({
  mode,
  onUnread,
  onClose,
}: {
  mode: Mode;
  onUnread: (count: number) => void;
  onClose: () => void;
}) {
  const { filter, setFilter, page, error, onOpen, onMore } = useInbox(
    mode,
    onUnread,
    onClose,
  );

  return (
    <Panel aria-labelledby="notifications-title">
      <Head>
        <CardTitle id="notifications-title">알림</CardTitle>
        <FilterChips<Filter>
          aria-label="알림 보기"
          value={filter}
          onChange={setFilter}
          items={[
            { value: 'all', label: '전체' },
            { value: 'unread', label: '읽지 않음' },
          ]}
        />
      </Head>
      {error && (
        <Banner theme="negative" role="alert">
          {error}
        </Banner>
      )}
      {page && page.items.length === 0 && (
        <EmptyState>
          {filter === 'unread'
            ? '읽지 않은 알림이 없어요.'
            : '아직 받은 알림이 없어요.'}
        </EmptyState>
      )}
      {page && page.items.length > 0 && (
        <List>
          {page.items.map((item) => (
            <li key={item.id}>
              <Item
                type="button"
                disabled={item.read && !item.target}
                onClick={() => onOpen(item)}
              >
                <span>
                  {item.feature}
                  <time dateTime={item.at}>{formatAgo(item.at)}</time>
                  {!item.read && (
                    <Dot>
                      <VisuallyHidden>읽지 않음</VisuallyHidden>
                    </Dot>
                  )}
                </span>
                <strong>
                  {item.summary ?? '더 이상 볼 수 없는 알림이에요.'}
                </strong>
              </Item>
            </li>
          ))}
        </List>
      )}
      {onMore && (
        <More>
          <TextButton onClick={onMore}>더보기</TextButton>
        </More>
      )}
    </Panel>
  );
}
