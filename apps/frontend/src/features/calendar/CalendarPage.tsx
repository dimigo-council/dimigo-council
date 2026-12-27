import { useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { PageHeader, TabTitle } from '../../app/PageHeader.tsx';
import * as A from '../activities/styles.ts';
import {
  Badge,
  Button,
  Chip,
  Icon,
  IconButton,
  SegmentedControl,
} from '../../dimi-ui-kit/index.ts';
import {
  iconArrowForwardIos,
  iconCampaign,
  iconKeyboardArrowLeft,
  iconKeyboardArrowRight,
} from '../../dimi-ui-kit/icons';
import {
  ButtonLink,
  Card,
  CardTitle,
  Dialog,
  InfoList,
  ItemRow,
  List,
  NavPage,
  PersonAvatar,
  RowLink,
  Stack,
  statusTone,
} from '../../components/ui/index.ts';
import {
  addDays,
  formatEventTime,
  formatLongDate,
  formatMonth,
  formatTimeRange,
  hourOf,
  startOfDay,
  toDay,
  today,
  weekdayName,
  weekdayOf,
} from '../../lib/date.ts';
import { nameOf, numberOf } from '../../lib/types.ts';
import { useMobile } from '../../lib/useMobile.ts';
import { useQueryParams } from '../../lib/useParams.ts';
import { getActivity, type ActivityDetail } from '../activities/api.ts';
import {
  getCalendar,
  getEvent,
  itemLabel,
  itemPath,
  type CalendarEvent,
  type CalendarItem,
} from './api.ts';
import * as S from './styles.ts';

type View = 'month' | 'week';

/** 주소: ?view=week&date=2026-11-10&department&council&event=3 */
function readParams(params: URLSearchParams) {
  const view: View = params.get('view') === 'week' ? 'week' : 'month';
  const date = params.get('date') ?? '';
  const valid =
    /^\d{4}-\d\d-\d\d$/.test(date) && !Number.isNaN(startOfDay(date).getTime());
  return {
    view,
    date: valid ? date : null,
    department: params.has('department'),
    council: params.has('council'),
    event: params.get('event'),
  };
}

const weekStart = (day: string) => addDays(day, -weekdayOf(day));
const monthStart = (day: string) => `${day.slice(0, 8)}01`;
const nextMonth = (day: string) => monthStart(addDays(monthStart(day), 31));

function daysOf(view: View, date: string) {
  const from = weekStart(view === 'week' ? date : monthStart(date));
  const length =
    view === 'week'
      ? 7
      : Math.ceil(
          (startOfDay(nextMonth(date)).getTime() - startOfDay(from).getTime()) /
            (7 * 86_400_000),
        ) * 7;
  return Array.from({ length }, (_, index) => addDays(from, index));
}

export async function calendarLoader({ request }: LoaderFunctionArgs) {
  const { view, date, department, council, event } = readParams(
    new URL(request.url).searchParams,
  );
  const detail = event ? await getEvent(event) : null;
  // 날짜 없이 일정만 열면(알림, 검색) 그 일정이 있는 달을 보여준다.
  const shown = date ?? (detail ? toDay(detail.startsAt) : today());
  const days = daysOf(view, shown);
  const [items, activity] = await Promise.all([
    getCalendar({
      from: days[0],
      to: days[days.length - 1],
      department,
      council,
    }),
    detail?.activity ? getActivity(detail.activity.id) : null,
  ]);
  return { items, date: shown, days, detail, activity };
}

/** 그날에 걸친 일정. 끝나는 시각이 0시면 그날은 넣지 않는다. */
function itemsOn(items: CalendarItem[], day: string) {
  const start = startOfDay(day).getTime();
  const end = start + 86_400_000;
  return items.filter((item) => {
    const from = Date.parse(item.startsAt);
    const to = Date.parse(item.endsAt);
    return from < end && (to > start || from >= start);
  });
}

/** 달력 (CAL-R1) */
export function CalendarPage() {
  const { items, date, days, detail, activity } =
    useLoaderData<typeof calendarLoader>();
  const [params, setParams] = useQueryParams();
  const { view, department, council } = readParams(params);
  const move = (step: number) =>
    setParams({
      date:
        view === 'week'
          ? addDays(date, step * 7)
          : step > 0
            ? nextMonth(date)
            : monthStart(addDays(monthStart(date), -1)),
    });
  /** 일정을 눌러도 보던 달력은 그대로 둔다. */
  const pathOf = (item: CalendarItem) => {
    if (item.target.type !== 'event') return itemPath(item);
    const next = new URLSearchParams(params);
    next.set('event', String(item.target.id));
    next.set('date', date);
    return `?${next}`;
  };
  const last = days[days.length - 1];
  const title =
    view === 'month'
      ? formatMonth(date)
      : `${formatMonth(days[0])} ${Number(days[0].slice(8))}–${
          days[0].slice(5, 7) === last.slice(5, 7)
            ? ''
            : `${Number(last.slice(5, 7))}월 `
        }${Number(last.slice(8))}일`;
  const isMobile = useMobile();
  const closeEvent = () => setParams({ event: null, date });

  if (isMobile && detail)
    return (
      <MobileEvent event={detail} activity={activity} onBack={closeEvent} />
    );
  if (isMobile) {
    const views = (
      <SegmentedControl<View>
        label="달력 보기"
        value={view}
        onChange={(next) =>
          setParams({ view: next === 'month' ? null : next, date })
        }
        items={[
          { value: 'month', label: '월' },
          { value: 'week', label: '주' },
        ]}
      />
    );
    const head = (
      <S.MobileHead>
        <CardTitle aria-live="polite">
          {view === 'month' ? title : title.replace(/^\d+년 /, '')}
        </CardTitle>
        <Button size="small" onClick={() => setParams({ date: today() })}>
          오늘
        </Button>
        <span>
          <IconButton
            theme="plain"
            icon={iconKeyboardArrowLeft}
            label="이전"
            onClick={() => move(-1)}
          />
          <IconButton
            theme="plain"
            icon={iconKeyboardArrowRight}
            label="다음"
            onClick={() => move(1)}
          />
        </span>
      </S.MobileHead>
    );
    const picked = itemsOn(items, date);
    return (
      <>
        <PageHeader title="일정" />
        {views}
        <S.Scope>
          <S.FixedChip>내 일정</S.FixedChip>
          <Chip
            selected={department}
            onClick={() => setParams({ department: department ? null : '' })}
          >
            부서
          </Chip>
          <Chip
            selected={council}
            onClick={() => setParams({ council: council ? null : '' })}
          >
            학생회 전체
          </Chip>
        </S.Scope>
        {view === 'month' ? (
          <>
            <Card aria-label={title}>
              {head}
              <S.MiniMonth>
                {days.slice(0, 7).map((day) => (
                  <span key={day}>{weekdayName(day)}</span>
                ))}
                {days.map((day) => {
                  const count = itemsOn(items, day).length;
                  return (
                    <S.MiniDay
                      key={day}
                      type="button"
                      $outside={!day.startsWith(date.slice(0, 7))}
                      aria-pressed={day === date}
                      aria-current={day === today() ? 'date' : undefined}
                      aria-label={`${formatLongDate(day)}${count > 0 ? `, 일정 ${count}개` : ''}`}
                      onClick={() => setParams({ date: day })}
                    >
                      <b>{Number(day.slice(8))}</b>
                      <i aria-hidden="true">
                        {Array.from({ length: Math.min(3, count) }, (_, n) => (
                          <u key={n} />
                        ))}
                      </i>
                    </S.MiniDay>
                  );
                })}
              </S.MiniMonth>
            </Card>
            <Card aria-labelledby="day-title">
              <CardTitle id="day-title">
                {formatLongDate(date).replace(/^\d+년 /, '')}{' '}
                {weekdayName(date)}요일
              </CardTitle>
              <MobileEvents items={picked} pathOf={pathOf} />
            </Card>
          </>
        ) : (
          <Card aria-label={title}>
            {head}
            {days.map((day) => (
              <S.AgendaDay
                key={day}
                aria-current={day === today() ? 'date' : undefined}
              >
                <div>
                  {weekdayName(day)}
                  <strong>{Number(day.slice(8))}</strong>
                </div>
                <MobileEvents items={itemsOn(items, day)} pathOf={pathOf} />
              </S.AgendaDay>
            ))}
          </Card>
        )}
      </>
    );
  }

  return (
    <>
      <PageHeader title="일정" />
      <Card>
        <Stack $gap={400}>
          <S.Toolbar>
            <div>
              <CardTitle aria-live="polite">{title}</CardTitle>
              <Button size="small" onClick={() => move(-1)}>
                이전
              </Button>
              <Button size="small" onClick={() => setParams({ date: today() })}>
                오늘
              </Button>
              <Button size="small" onClick={() => move(1)}>
                다음
              </Button>
            </div>
            <div>
              <S.FixedChip>내 일정</S.FixedChip>
              <Chip
                selected={department}
                onClick={() =>
                  setParams({ department: department ? null : '' })
                }
              >
                부서
              </Chip>
              <Chip
                selected={council}
                onClick={() => setParams({ council: council ? null : '' })}
              >
                학생회 전체
              </Chip>
              <SegmentedControl<View>
                label="달력 보기"
                value={view}
                onChange={(next) =>
                  setParams({ view: next === 'month' ? null : next, date })
                }
                items={[
                  { value: 'month', label: '월' },
                  { value: 'week', label: '주' },
                ]}
              />
            </div>
          </S.Toolbar>
          <S.Scroll tabIndex={0} role="region" aria-label={title}>
            {view === 'month' ? (
              <MonthView
                items={items}
                days={days}
                month={date.slice(0, 7)}
                pathOf={pathOf}
              />
            ) : (
              <WeekView items={items} days={days} pathOf={pathOf} />
            )}
          </S.Scroll>
        </Stack>
      </Card>
      {detail && (
        <EventDialog event={detail} activity={activity} onClose={closeEvent} />
      )}
    </>
  );
}

interface ViewProps {
  items: CalendarItem[];
  days: string[];
  pathOf: (item: CalendarItem) => string;
}

const keyOf = ({ target, marks }: CalendarItem) =>
  `${target.type}-${target.id}-${marks}`;

function EventBar({ item, to }: { item: CalendarItem; to: string }) {
  const label = itemLabel(item);
  return (
    <S.EventLink to={to} title={label} preventScrollReset>
      {label}
    </S.EventLink>
  );
}

function MonthView({
  items,
  days,
  month,
  pathOf,
}: ViewProps & { month: string }) {
  return (
    <S.Month>
      {days.slice(0, 7).map((day) => (
        <span key={day}>{weekdayName(day)}</span>
      ))}
      {days.map((day) => (
        <S.Day key={day} $outside={!day.startsWith(month)}>
          <time
            dateTime={day}
            aria-current={day === today() ? 'date' : undefined}
          >
            {Number(day.slice(8))}
          </time>
          {itemsOn(items, day).map((item) => (
            <EventBar key={keyOf(item)} item={item} to={pathOf(item)} />
          ))}
        </S.Day>
      ))}
    </S.Month>
  );
}

/** 시각이 있는 일정. 업무와 설문의 날짜는 종일 줄에 둔다. */
const isTimed = (item: CalendarItem) => !item.allDay && !item.marks;

/** 겹치는 일정을 나란히 놓는다. 이어서 겹치는 묶음마다 필요한 칸 수를 센다. */
function placeItems(items: CalendarItem[], day: string) {
  const dayStart = startOfDay(day).getTime();
  const hour = (at: string) => {
    const offset = Date.parse(at) - dayStart;
    if (offset <= 0) return 0;
    return offset >= 86_400_000 ? 24 : hourOf(at);
  };
  const placed = itemsOn(items, day)
    .filter(isTimed)
    .map((item) => {
      // 짧은 일정도 제목을 읽을 수 있게 30분만큼은 차지한다. 자정을 넘기지는 않는다.
      const start = Math.min(hour(item.startsAt), 23.5);
      const end = Math.max(hour(item.endsAt), start + 0.5);
      return { item, start, end, lane: 0, lanes: 1 };
    })
    .sort((a, b) => a.start - b.start);
  let group: typeof placed = [];
  let groupEnd = 0;
  const close = () => {
    const lanes = Math.max(0, ...group.map(({ lane }) => lane)) + 1;
    for (const entry of group) entry.lanes = lanes;
    group = [];
  };
  for (const entry of placed) {
    if (entry.start >= groupEnd) close();
    const busy = new Set(
      group.filter(({ end }) => end > entry.start).map(({ lane }) => lane),
    );
    while (busy.has(entry.lane)) entry.lane += 1;
    group.push(entry);
    groupEnd = Math.max(group.length > 1 ? groupEnd : 0, entry.end);
  }
  close();
  return placed;
}

const hourLabel = (hour: number) =>
  `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}시`;

function WeekView({ items, days, pathOf }: ViewProps) {
  const columns = days.map((day) => placeItems(items, day));
  const all = columns.flat();
  // 기본은 오전 9시부터 오후 10시까지. 벗어난 일정이 있으면 늘린다.
  const first = Math.floor(Math.min(9, ...all.map(({ start }) => start)));
  const last = Math.ceil(Math.max(22, ...all.map(({ end }) => end)));
  return (
    <S.Week>
      <S.WeekHead>
        <span />
        {days.map((day) => (
          <div key={day} aria-current={day === today() ? 'date' : undefined}>
            {weekdayName(day)}
            <strong>{Number(day.slice(8))}</strong>
          </div>
        ))}
      </S.WeekHead>
      <S.AllDay>
        <span>종일</span>
        {days.map((day) => (
          <div key={day}>
            {itemsOn(items, day)
              .filter((item) => !isTimed(item))
              .map((item) => (
                <EventBar key={keyOf(item)} item={item} to={pathOf(item)} />
              ))}
          </div>
        ))}
      </S.AllDay>
      <S.Hours>
        <div>
          {Array.from({ length: last - first }, (_, index) => (
            <span key={index}>{hourLabel(first + index)}</span>
          ))}
        </div>
        {days.map((day, index) => (
          <div key={day}>
            {columns[index].map(({ item, start, end, lane, lanes }) => (
              <S.EventLink
                key={keyOf(item)}
                to={pathOf(item)}
                preventScrollReset
                style={{
                  top: (start - first) * S.HOUR_HEIGHT + 2,
                  height: (end - start) * S.HOUR_HEIGHT - 4,
                  left: `calc(${(lane / lanes) * 100}% + 4px)`,
                  width: `calc(${100 / lanes}% - 8px)`,
                }}
              >
                {item.title}
                <small>{formatTimeRange(item.startsAt, item.endsAt)}</small>
              </S.EventLink>
            ))}
          </div>
        ))}
      </S.Hours>
    </S.Week>
  );
}

const typeName = { task: '업무', survey: '설문', event: '' };

/** 모바일의 하루 일정 */
function MobileEvents({ items, pathOf }: Pick<ViewProps, 'items' | 'pathOf'>) {
  if (items.length === 0) return <S.NoEvent>일정이 없어요</S.NoEvent>;
  return (
    <S.Events>
      {items.map((item) => (
        <li key={keyOf(item)}>
          <div>
            <strong>
              <RowLink to={pathOf(item)}>{itemLabel(item)}</RowLink>
            </strong>
            <span>
              {[
                isTimed(item)
                  ? formatTimeRange(item.startsAt, item.endsAt)
                  : '종일',
                typeName[item.target.type],
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
          <Icon icon={iconArrowForwardIos} size={16} />
        </li>
      ))}
    </S.Events>
  );
}

const locationOf = (location: string | null) =>
  location && /^https?:\/\/\S+$/i.test(location) ? (
    <a href={location} target="_blank" rel="noreferrer">
      {location}
    </a>
  ) : (
    location
  );

/** 모바일의 일정 상세 (CAL-R2) */
function MobileEvent({
  event,
  activity,
  onBack,
}: {
  event: CalendarEvent;
  activity: ActivityDetail | null;
  onBack: () => void;
}) {
  const { departments, members } = event;
  return (
    <>
      <NavPage onBack={onBack} />
      <TabTitle>{event.title}</TabTitle>
      <A.HeadCard as="header">
        <A.HeadMain>
          <h1>{event.title}</h1>
          <p>{formatEventTime(event)}</p>
          <InfoList
            items={[
              ['장소', locationOf(event.location)],
              [
                '참여자',
                event.forEveryone
                  ? '학생회 전체'
                  : [
                      departments.map(({ name }) => name).join(', '),
                      members.length > 0 && `${members.length}명`,
                    ]
                      .filter(Boolean)
                      .join(' · '),
              ],
              ['설명', event.description],
            ]}
          />
        </A.HeadMain>
      </A.HeadCard>
      {activity && (
        <Card>
          <Stack $gap={300}>
            <CardTitle>연결된 활동</CardTitle>
            <List>
              <ItemRow
                icon={iconCampaign}
                title={activity.title}
                text={[numberOf(activity.id), activity.department?.name]
                  .filter(Boolean)
                  .join(' · ')}
                to={`/work/activities/${activity.id}`}
                aside={
                  <Badge theme={statusTone.activity[activity.status]}>
                    {activity.status}
                  </Badge>
                }
              />
            </List>
          </Stack>
        </Card>
      )}
      {members.length > 0 && (
        <Card>
          <Stack $gap={300}>
            <CardTitle>참여자</CardTitle>
            {members.map((member) => (
              <S.Person key={member.id}>
                <PersonAvatar
                  size="medium"
                  name={nameOf(member)}
                  aria-hidden="true"
                />
                {nameOf(member)}
              </S.Person>
            ))}
          </Stack>
        </Card>
      )}
    </>
  );
}

/** 일정 상세 (CAL-R2) */
function EventDialog({
  event,
  activity,
  onClose,
}: {
  event: CalendarEvent;
  activity: ActivityDetail | null;
  onClose: () => void;
}) {
  const people = event.members.map((member) => nameOf(member)).join(', ');
  const participants = event.forEveryone
    ? '학생회 전체'
    : [event.departments.map(({ name }) => name).join(', '), people]
        .filter(Boolean)
        .join(' · ');
  const activityPath = activity && `/work/activities/${activity.id}`;
  return (
    <Dialog
      title={event.title}
      description={formatEventTime(event)}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>닫기</Button>
          {activityPath && (
            <ButtonLink theme="accent" variant="primary" to={activityPath}>
              활동 보기
            </ButtonLink>
          )}
        </>
      }
    >
      <InfoList
        items={[
          ['장소', locationOf(event.location)],
          ['참여자', participants],
          ['설명', event.description],
        ]}
      />
      {activity && activityPath && (
        <section>
          <CardTitle as="h3">연결된 활동</CardTitle>
          <List>
            <ItemRow
              icon={iconCampaign}
              title={activity.title}
              text={[numberOf(activity.id), activity.department?.name]
                .filter(Boolean)
                .join(' · ')}
              to={activityPath}
              aside={
                <Badge theme={statusTone.activity[activity.status]}>
                  {activity.status}
                </Badge>
              }
            />
          </List>
        </section>
      )}
    </Dialog>
  );
}
