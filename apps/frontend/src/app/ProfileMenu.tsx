import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import styled, { css } from 'styled-components';
import {
  Icon,
  interactive,
  resetButton,
  SegmentedControl,
  type KitIcon,
} from '../dimi-ui-kit/index.ts';
import {
  iconGroup,
  iconKeyboardArrowDown,
  iconLogout,
  iconSettings,
} from '../dimi-ui-kit/icons';
import { Note, PersonAvatar, usePopover } from '../components/ui/index.ts';
import { saveMode, type Mode } from './mode.ts';
import { logout, useSession } from './session.ts';

const Root = styled.div`
  position: relative;
`;

const Trigger = styled.button`
  ${({ theme: t }) => css`
    ${interactive(t, { inset: '-4px', radius: 'm' })}
    ${resetButton}
    display: flex;
    align-items: center;
    gap: ${t.spacing[200]};
  `}
`;

const Name = styled.span<{ $collapse?: boolean }>`
  ${({ theme: t, $collapse }) => css`
    display: grid;
    min-width: 0;
    color: ${t.colors.core.glyph.primary};

    > strong {
      ${$collapse ? t.text.calloutStrong : t.text.bodyStrong}
    }
    > span {
      ${t.text.footnoteRegular}
      color: ${t.colors.core.glyph.secondary};
    }
    ${
      $collapse &&
      css`
        @media (max-width: 860px) {
          display: none;
        }
      `
    }
  `}
`;

/** Figma Profile Menu: 너비 280, 안쪽 16, 묶음 사이 12 */
const Panel = styled.div`
  ${({ theme: t }) => css`
    position: absolute;
    top: calc(100% + 16px);
    right: 0;
    z-index: 1;
    display: grid;
    gap: ${t.spacing[300]};
    box-sizing: border-box;
    width: 280px;
    padding: ${t.spacing[400]};
    border: 1px solid ${t.colors.core.outline};
    border-radius: ${t.radius['2xl']};
    background: ${t.colors.background.primary};
    box-shadow: ${t.shadow.floating};
  `}
`;

const Person = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[300]};
`;

const ModeSwitch = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[200]};
`;

const Items = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    padding-top: ${t.spacing[100]};
    border-top: 1px solid ${t.colors.core.line};
  `}
`;

const itemStyles = css`
  ${({ theme: t }) => css`
    ${interactive(t, { inset: '0 -8px', radius: 'm' })}
    ${resetButton}
    ${t.text.bodyRegular}
    display: flex;
    align-items: center;
    gap: ${t.spacing[300]};
    padding: ${t.spacing[300]} 0;
    color: ${t.colors.core.glyph.primary};
    text-decoration: none;
  `}
`;
const ItemLink = styled(Link)`
  ${itemStyles}
`;
const ItemButton = styled.button`
  ${itemStyles}
`;

const itemContent = (icon: KitIcon, label: ReactNode) => (
  <>
    <Icon icon={icon} size={20} />
    {label}
  </>
);

/** 프로필 메뉴: 화면 전환(HED-06), 유저 목록 관리(HED-07), 알림 설정, 로그아웃(HED-08) */
export function ProfileMenu({ mode }: { mode: Mode }) {
  const session = useSession();
  const navigate = useNavigate();
  const { ref, open, setOpen } = usePopover<HTMLDivElement>();
  const council = mode === 'council';
  const name = (
    <>
      <strong>{session.name}</strong>
      <span>{council ? session.councilRole : session.affiliation}</span>
    </>
  );
  const avatar = (
    <PersonAvatar
      name={session.name}
      src={session.pictureUrl ?? undefined}
      size="medium"
      aria-hidden="true"
    />
  );

  const onMode = (next: Mode) => {
    if (next === mode) return;
    saveMode(next);
    setOpen(false);
    void navigate(next === 'council' ? '/work' : '/');
  };
  const onLogout = async () => {
    await logout();
    await navigate('/login', { replace: true });
  };

  return (
    <Root ref={ref}>
      <Trigger
        type="button"
        aria-expanded={open}
        aria-label={`${session.name} 메뉴`}
        onClick={() => setOpen(!open)}
      >
        {avatar}
        <Name $collapse>{name}</Name>
        <Icon icon={iconKeyboardArrowDown} size={24} />
      </Trigger>
      {open && (
        <Panel>
          <Person>
            {avatar}
            <Name>{name}</Name>
          </Person>
          {session.isCouncil && (
            <ModeSwitch>
              <Note as="span">화면 전환</Note>
              <SegmentedControl<Mode>
                label="화면 전환"
                value={mode}
                onChange={onMode}
                items={[
                  { value: 'council', label: '학생회' },
                  { value: 'visitor', label: '방문자' },
                ]}
              />
            </ModeSwitch>
          )}
          <Items>
            {session.isRosterAdmin && (
              <ItemLink to="/roster" onClick={() => setOpen(false)}>
                {itemContent(iconGroup, '유저 목록 관리')}
              </ItemLink>
            )}
            <ItemLink
              to={`${council ? '/work' : ''}/settings/notifications`}
              onClick={() => setOpen(false)}
            >
              {itemContent(iconSettings, '알림 설정')}
            </ItemLink>
            <ItemButton type="button" onClick={() => void onLogout()}>
              {itemContent(iconLogout, '로그아웃')}
            </ItemButton>
          </Items>
        </Panel>
      )}
    </Root>
  );
}
