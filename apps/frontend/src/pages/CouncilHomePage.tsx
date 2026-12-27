import { useLoaderData } from 'react-router';
import { PageHeader } from '../app/PageHeader.tsx';
import { useSession } from '../app/session.ts';
import { Badge } from '../dimi-ui-kit/index.ts';
import {
  iconAlternateEmail,
  iconAssignment,
  iconCalendarToday,
} from '../dimi-ui-kit/icons';
import {
  Card,
  CardHead,
  CardTitle,
  EmptyState,
  ItemRow,
  List,
  ListRow,
  MoreLink,
  Note,
  RowLink,
  Stack,
  statusTone,
  TwoColumn,
} from '../components/ui/index.ts';
import { ActivityStatusCard } from '../features/activities/ActivityStatusCard.tsx';
import { listActivities } from '../features/activities/api.ts';
import { itemPath, type CalendarItem } from '../features/calendar/api.ts';
import { listSurveys } from '../features/surveys/api.ts';
import { UrgentSurveyCard } from '../features/surveys/UrgentSurveyCard.tsx';
import { isDue, listTasks, tagOf, type Task } from '../features/tasks/api.ts';
import { api } from '../lib/api.ts';
import { dayDiff, formatShortDate, formatTime } from '../lib/date.ts';
import { nameOf, type PersonRef } from '../lib/types.ts';
import { useMobile } from '../lib/useMobile.ts';
import * as S from './homeStyles.ts';

/** GET /home/council (HOM-05, HOM-06, HOM-08) */
interface CouncilHome {
  summary: { checkToday: number; newInquiries: number };
  metrics: {
    openSurveys: { value: number; startedThisWeek: number };
    pendingInquiries: { value: number; receivedLast7Days: number };
    activeActivities: { value: number; completedThisMonth: number };
    myTasks: { value: number; dueToday: number };
  };
  collaboration: {
    unreadMentions: {
      total: number;
      items: {
        id: number;
        roomId: number;
        text: string;
        author: PersonRef | null;
      }[];
    };
    todayEvents: CalendarItem[];
    tasksToReview: { total: number; items: { id: number; title: string }[] };
  };
}

export async function councilHomeLoader() {
  const [home, activities, surveys, tasks] = await Promise.all([
    api<CouncilHome>('/home/council'),
    listActivities({ hideOnHold: true }),
    listSurveys(),
    listTasks({ mine: true, open: true }),
  ]);
  return { home, activities, surveys, tasks };
}

/** 학생회 홈 (HOM-02, HOM-03, HOM-05~08) */
export function CouncilHomePage() {
  const { home, activities, surveys, tasks } =
    useLoaderData<typeof councilHomeLoader>();
  const { name } = useSession();
  const isMobile = useMobile();
  const { summary, metrics, collaboration } = home;
  const cards: [label: string, value: number, note: string][] = [
    [
      '진행 중인 설문',
      metrics.openSurveys.value,
      `최근 7일 시작 ${metrics.openSurveys.startedThisWeek}건`,
    ],
    [
      '처리 대기 질의',
      metrics.pendingInquiries.value,
      `최근 7일 접수 ${metrics.pendingInquiries.receivedLast7Days}건`,
    ],
    [
      '추진 중인 활동',
      metrics.activeActivities.value,
      `이번 달 완료 ${metrics.activeActivities.completedThisMonth}건`,
    ],
    [
      '나의 업무',
      metrics.myTasks.value,
      `오늘 마감 ${metrics.myTasks.dueToday}건`,
    ],
  ];

  return (
    <>
      <PageHeader
        title={`안녕하세요, ${name}님`}
        tabTitle="홈"
        smallDescription
        description={`오늘 확인할 업무 ${summary.checkToday}건과 새로 접수된 질의 ${summary.newInquiries}건이 있어요.`}
      />
      <S.Metrics aria-label="주요 지표">
        {cards.map(([label, value, note]) => (
          <S.Metric key={label}>
            <h2>{label}</h2>
            <strong>
              {value}
              <span>건</span>
            </strong>
            <Note>{note}</Note>
          </S.Metric>
        ))}
      </S.Metrics>
      {isMobile ? (
        <>
          <MyTasks tasks={tasks} />
          <Collaboration {...collaboration} />
          <UrgentSurveyCard surveys={surveys} />
          <ActivityStatusCard activities={activities} base="/work/activities" />
        </>
      ) : (
        <TwoColumn>
          <ActivityStatusCard activities={activities} base="/work/activities" />
          <Stack>
            <UrgentSurveyCard surveys={surveys} />
            <MyTasks tasks={tasks} />
            <Collaboration {...collaboration} />
          </Stack>
        </TwoColumn>
      )}
    </>
  );
}

/** 나의 업무 (HOM-07) */
function MyTasks({ tasks }: { tasks: Task[] }) {
  const isMobile = useMobile();
  return (
    <Card aria-labelledby="my-tasks-title">
      <Stack $gap={300}>
        <CardHead>
          <CardTitle id="my-tasks-title">나의 업무</CardTitle>
          <MoreLink to="/work/tasks">업무 보드</MoreLink>
        </CardHead>
        {tasks.length > 0 ? (
          <List>
            {tasks.slice(0, 3).map((task) => {
              const to = `/work/tasks/${task.id}`;
              const badge = (
                <Badge theme={statusTone.task[task.status]}>
                  {task.status}
                </Badge>
              );
              const due = (
                <S.Due dateTime={task.dueAt} $due={isDue(task)}>
                  {dayDiff(Date.now(), task.dueAt) === 0
                    ? '오늘'
                    : formatShortDate(task.dueAt)}
                  {isMobile && ' 마감'}
                </S.Due>
              );
              return isMobile ? (
                <ListRow
                  key={task.id}
                  title={task.title}
                  to={to}
                  badges={badge}
                  date={due}
                  meta={tagOf(task) ?? '활동 연결 없음'}
                />
              ) : (
                <S.HomeRow key={task.id}>
                  {badge}
                  <span>
                    <RowLink to={to}>{task.title}</RowLink>
                  </span>
                  {due}
                </S.HomeRow>
              );
            })}
          </List>
        ) : (
          <EmptyState compact>맡은 업무가 없어요.</EmptyState>
        )}
      </Stack>
    </Card>
  );
}

/** 내 협업 요약 (HOM-08). 누르면 가장 앞의 원문으로 간다. */
function Collaboration({
  unreadMentions,
  todayEvents,
  tasksToReview,
}: CouncilHome['collaboration']) {
  const isMobile = useMobile();
  const count = (value: number, accent = false) =>
    isMobile ? (
      <Badge theme={value > 0 ? 'accent' : 'grayscale'}>{value}</Badge>
    ) : (
      <S.Count $accent={accent}>{value}</S.Count>
    );
  const mention = unreadMentions.items[0];
  const event = todayEvents[0];
  const review = tasksToReview.items[0];
  return (
    <Card aria-labelledby="collaboration-title">
      <Stack $gap={300}>
        <CardTitle id="collaboration-title">내 협업 요약</CardTitle>
        <List>
          <ItemRow
            icon={iconAlternateEmail}
            title="읽지 않은 멘션"
            text={
              mention
                ? `${nameOf(mention.author, '알 수 없음')}: ${mention.text || '파일'}`
                : '읽지 않은 멘션이 없어요.'
            }
            to={mention && `/work/chat/${mention.roomId}?message=${mention.id}`}
            aside={count(unreadMentions.total, unreadMentions.total > 0)}
          />
          <ItemRow
            icon={iconCalendarToday}
            title="오늘 일정"
            text={
              event
                ? [
                    !event.allDay && !event.marks && formatTime(event.startsAt),
                    event.title,
                    event.marks,
                  ]
                    .filter(Boolean)
                    .join(' ')
                : '오늘 일정이 없어요.'
            }
            to={event && itemPath(event)}
            aside={count(todayEvents.length)}
          />
          <ItemRow
            icon={iconAssignment}
            title="내가 검토할 업무"
            text={review ? review.title : '검토할 업무가 없어요.'}
            to={review && `/work/tasks/${review.id}`}
            aside={count(tasksToReview.total)}
          />
        </List>
      </Stack>
    </Card>
  );
}
