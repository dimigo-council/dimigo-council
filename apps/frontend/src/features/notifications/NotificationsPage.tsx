import { Link } from 'react-router';
import styled, { css } from 'styled-components';
import { useIsCouncil } from '../../app/mode.ts';
import { PageHeader } from '../../app/PageHeader.tsx';
import {
  Banner,
  Icon,
  interactive,
  resetButton,
  SegmentedControl,
  TextButton,
} from '../../dimi-ui-kit/index.ts';
import { iconSettings } from '../../dimi-ui-kit/icons';
import {
  Card,
  EmptyState,
  List,
  NavActions,
  VisuallyHidden,
} from '../../components/ui/index.ts';
import { formatAgo } from '../../lib/date.ts';
import { Dot, useInbox, type Filter } from './NotificationBell.tsx';
import { features } from './NotificationSettingsPage.tsx';

const icons = new Map(features.map(([feature, icon]) => [feature, icon]));

const Item = styled.button`
  ${({ theme: t }) => css`
    ${interactive(t, { inset: '4px -8px', radius: 'm' })}
    ${resetButton}
    display: flex;
    align-items: flex-start;
    gap: ${t.spacing[300]};
    width: 100%;
    padding: ${t.spacing[300]} 0;
    border-bottom: 1px solid ${t.colors.core.line};

    li:last-child > & {
      border-bottom: 0;
    }
    > svg {
      color: ${t.colors.core.glyph.secondary};
    }
    > span {
      display: grid;
      flex: 1;
      gap: ${t.spacing[50]};
      min-width: 0;
      overflow-wrap: anywhere;
    }
    small {
      ${t.text.footnoteRegular}
      display: flex;
      align-items: center;
      gap: ${t.spacing[100]};
      color: ${t.colors.core.glyph.secondary};
    }
    time {
      margin-left: auto;
    }
    strong {
      ${t.text.bodyStrong}
      color: ${t.colors.core.glyph.primary};
    }
    p {
      ${t.text.calloutRegular}
      margin: 0;
      color: ${t.colors.core.glyph.secondary};
    }
    &:disabled {
      cursor: default;
    }
  `}
`;

const SettingsLink = styled(Link)`
  display: inline-flex;
  color: ${({ theme }) => theme.colors.core.glyph.primary};
`;

/** 알림함 (NTF-R1). 모바일에서 헤더의 종을 누르면 열린다. */
export function NotificationsPage() {
  const council = useIsCouncil();
  const { filter, setFilter, page, error, onOpen, onMore } = useInbox(
    council ? 'council' : 'visitor',
  );
  return (
    <>
      <NavActions>
        <SettingsLink
          to={`${council ? '/work' : ''}/settings/notifications`}
          aria-label="알림 설정"
        >
          <Icon icon={iconSettings} size={24} />
        </SettingsLink>
      </NavActions>
      <PageHeader title="알림" />
      <SegmentedControl<Filter>
        label="알림 보기"
        value={filter}
        onChange={setFilter}
        items={[
          { value: 'all', label: '전체' },
          { value: 'unread', label: '읽지 않음' },
        ]}
      />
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
        <Card>
          <List>
            {page.items.map((item) => (
              <li key={item.id}>
                <Item
                  type="button"
                  disabled={item.read && !item.target}
                  onClick={() => onOpen(item)}
                >
                  <Icon icon={icons.get(item.feature)!} size={24} />
                  <span>
                    <small>
                      {item.feature}
                      {!item.read && (
                        <Dot>
                          <VisuallyHidden>읽지 않음</VisuallyHidden>
                        </Dot>
                      )}
                      <time dateTime={item.at}>{formatAgo(item.at)}</time>
                    </small>
                    <strong>{item.type}</strong>
                    <p>{item.summary ?? '더 이상 볼 수 없는 알림이에요.'}</p>
                  </span>
                </Item>
              </li>
            ))}
          </List>
        </Card>
      )}
      {onMore && <TextButton onClick={onMore}>더보기</TextButton>}
    </>
  );
}
