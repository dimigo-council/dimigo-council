import { useNavigate } from 'react-router';
import styled, { css } from 'styled-components';
import { saveMode, useIsCouncil, type Mode } from '../app/mode.ts';
import { PageHeader } from '../app/PageHeader.tsx';
import { relatedSites } from '../app/relatedSites.ts';
import { logout, useSession } from '../app/session.ts';
import {
  Button,
  Icon,
  SegmentedControl,
  type KitIcon,
} from '../dimi-ui-kit/index.ts';
import {
  iconArticle,
  iconBook,
  iconCalendarMonth,
  iconContract,
  iconForum,
  iconGroup,
  iconKeyboardArrowRight,
  iconLink,
  iconSettings,
  iconShield,
} from '../dimi-ui-kit/icons';
import {
  Card,
  ItemRow,
  List,
  Note,
  PersonAvatar,
  RowAnchor,
  Stack,
} from '../components/ui/index.ts';

const Person = styled(Card)`
  ${({ theme: t }) => css`
    display: flex;
    align-items: center;
    gap: ${t.spacing[300]};

    strong {
      ${t.text.headlineStrong}
      display: block;
      color: ${t.colors.core.glyph.primary};
    }
    div > span {
      ${t.text.calloutRegular}
      color: ${t.colors.core.glyph.secondary};
    }
  `}
`;

const Label = styled.strong`
  ${({ theme: t }) => css`
    ${t.text.calloutStrong}
    color: ${t.colors.core.glyph.primary};
  `}
`;

type Item = [to: string, label: string, icon: KitIcon];

function Menu({ items, label }: { items: Item[]; label: string }) {
  return (
    <Card aria-label={label}>
      <List>
        {items.map(([to, name, icon]) => (
          <ItemRow
            key={to}
            icon={icon}
            title={name}
            to={to}
            aside={<Icon icon={iconKeyboardArrowRight} size={20} />}
          />
        ))}
      </List>
    </Card>
  );
}

/** 모바일의 전체 탭: 탭에 없는 화면, 화면 전환(HED-06), 관련 사이트(FOT-01), 로그아웃(HED-08) */
export function MenuPage() {
  const session = useSession();
  const navigate = useNavigate();
  const council = useIsCouncil();
  const base = council ? '/work' : '';
  const settings: Item = [
    `${base}/settings/notifications`,
    '알림 설정',
    iconSettings,
  ];
  const roster: Item[] = session.isRosterAdmin
    ? [['/roster', '유저 목록 관리', iconGroup]]
    : [];

  const onMode = (next: Mode) => {
    if ((next === 'council') === council) return;
    saveMode(next);
    void navigate(next === 'council' ? '/work' : '/');
  };
  const onLogout = async () => {
    await logout();
    await navigate('/login', { replace: true });
  };

  return (
    <>
      <PageHeader title="전체" />
      <Person>
        <PersonAvatar
          size="large"
          name={session.name}
          src={session.pictureUrl ?? undefined}
          aria-hidden="true"
        />
        <div>
          <strong>{session.name}</strong>
          <span>{council ? session.councilRole : session.affiliation}</span>
        </div>
      </Person>
      {session.isCouncil && (
        <Card>
          <Stack $gap={200}>
            <Label>화면 전환</Label>
            <SegmentedControl<Mode>
              label="화면 전환"
              value={council ? 'council' : 'visitor'}
              onChange={onMode}
              items={[
                { value: 'council', label: '학생회' },
                { value: 'visitor', label: '방문자' },
              ]}
            />
            {council && (
              <Note>방문자로 바꾸면 일반 학생과 같은 화면을 볼 수 있어요.</Note>
            )}
          </Stack>
        </Card>
      )}
      {council ? (
        <>
          <Menu
            label="메뉴"
            items={[
              ['/work/calendar', '일정', iconCalendarMonth],
              ['/work/surveys', '설문', iconArticle],
              ['/work/inquiries', '질문과 건의', iconForum],
              ['/work/records', '활동 기록', iconBook],
            ]}
          />
          <Menu label="관리와 설정" items={[...roster, settings]} />
        </>
      ) : (
        <Menu
          label="메뉴"
          items={[['/records', '활동 기록', iconBook], ...roster, settings]}
        />
      )}
      <Card aria-label="관련 사이트와 약관">
        <List>
          {relatedSites.map((site) => (
            <ItemRow
              key={site.href}
              icon={site.icon}
              title={
                <RowAnchor href={site.href} target="_blank" rel="noreferrer">
                  {site.label}
                </RowAnchor>
              }
              aside={<Icon icon={iconLink} size={20} />}
            />
          ))}
          {(
            [
              ['/privacy', '개인정보처리방침', iconShield],
              ['/terms', '이용약관', iconContract],
            ] as Item[]
          ).map(([to, label, icon]) => (
            <ItemRow
              key={to}
              icon={icon}
              title={label}
              to={to}
              aside={<Icon icon={iconKeyboardArrowRight} size={20} />}
            />
          ))}
        </List>
      </Card>
      <Button fullWidth onClick={() => void onLogout()}>
        로그아웃
      </Button>
    </>
  );
}
