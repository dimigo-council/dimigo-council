import { useState, type ReactNode } from 'react';
import {
  Link,
  redirect,
  useLoaderData,
  useNavigate,
  useRevalidator,
  type LoaderFunctionArgs,
} from 'react-router';
import styled, { css } from 'styled-components';
import { TabTitle } from '../../app/PageHeader.tsx';
import { useBasePath, useIsCouncil } from '../../app/mode.ts';
import { currentSession } from '../../app/session.ts';
import {
  Badge,
  Banner,
  Button,
  buttonStyles,
  Icon,
  IconButton,
  TextButton,
  Timeline,
  type KitIcon,
} from '../../dimi-ui-kit/index.ts';
import {
  iconAdd,
  iconArrowForwardIos,
  iconAssignment,
  iconCalendarToday,
  iconChatBubble,
  iconDelete,
  iconForum,
  iconGroups,
  iconLink,
  iconPerson,
  iconPersonAdd,
  iconShare,
  iconStylusNote,
} from '../../dimi-ui-kit/icons';
import {
  Breadcrumbs,
  ButtonLink,
  Card,
  CardHead,
  CardTitle,
  ConfirmDialog,
  DateField,
  Dialog,
  EmptyState,
  FieldGroup,
  FieldRow,
  FilterChips,
  InfoList,
  ItemRow,
  List,
  NavActions,
  NavMenu,
  Note,
  OptionCard,
  ScopeBadge,
  Stack,
  statusTone,
  TextButtonLink,
  TextField,
  TwoColumn,
  useToast,
} from '../../components/ui/index.ts';
import { formatFullDate, formatShortDate, today } from '../../lib/date.ts';
import { nameOf, numberOf } from '../../lib/types.ts';
import { useAction } from '../../lib/useAction.ts';
import { useMobile } from '../../lib/useMobile.ts';
import { FileRow } from '../files/FileRow.tsx';
import { getInquiry, isDisclosed, type Inquiry } from '../inquiries/api.ts';
import { listSurveys } from '../surveys/api.ts';
import { listTasks, type Task } from '../tasks/api.ts';
import {
  activityScopes,
  addHistory,
  deleteHistory,
  getActivity,
  getInternalContext,
  historyKinds,
  setActivityScope,
  type ActivityDetail,
  type ActivityHistory,
  type ActivityPlan,
  type ActivityScope,
  type HistoryKind,
  type InternalContext,
} from './api.ts';
import { DeleteActivityDialog } from './parts.tsx';
import * as S from './styles.ts';

interface DetailData {
  activity: ActivityDetail;
  inquiries: Inquiry[];
  tasks: Task[];
  internal: InternalContext | null;
}

const linkedInquiries = (activity: ActivityDetail) =>
  Promise.all(activity.inquiries.map(({ id }) => getInquiry(id)));

/** 방문자 모드. 학생회 활동의 링크를 열면 학생회 모드로 바꾼다 (볼 수 없는 사람에게는 404다). */
export async function activityLoader({
  params,
}: LoaderFunctionArgs): Promise<DetailData | Response> {
  const activity = await getActivity(params.activityId ?? '');
  if (activity.scope !== '전체 공개')
    return redirect(`/work/activities/${activity.id}`);
  const inquiries = await linkedInquiries(activity);
  const base = { tasks: [], internal: null };
  if (!currentSession()?.isCouncil) return { activity, inquiries, ...base };
  // 서버는 학생회에게 공개되지 않은 질의와 시작 전 설문도 준다. 방문자 모드에서는 뺀다.
  const open = new Set(
    activity.surveys.length > 0
      ? (await listSurveys({ mode: 'visitor' })).map(({ id }) => id)
      : [],
  );
  return {
    activity: {
      ...activity,
      surveys: activity.surveys.filter(({ id }) => open.has(id)),
    },
    inquiries: inquiries.filter((item) => item.mine || isDisclosed(item)),
    ...base,
  };
}

export async function councilActivityLoader({
  params,
}: LoaderFunctionArgs): Promise<DetailData> {
  const activity = await getActivity(params.activityId ?? '');
  const [inquiries, tasks, internal] = await Promise.all([
    linkedInquiries(activity),
    listTasks({ activityId: activity.id }),
    getInternalContext(activity.id),
  ]);
  return { activity, inquiries, tasks, internal };
}

/** 활동 상세 (AGD-R2) */
export function ActivityDetailPage() {
  const { activity, inquiries, tasks, internal } =
    useLoaderData() as DetailData;
  const council = useIsCouncil();
  const base = useBasePath();
  const isMobile = useMobile();

  const history = <HistoryCard key={activity.id} activity={activity} />;
  const plan = <PlanCard title={activity.title} plan={activity.plan} />;
  const scope = council && (
    <ScopeCard key={activity.scope} activity={activity} />
  );
  const surveys = <SurveysCard activity={activity} />;
  const work = (
    <>
      {council && <TasksCard tasks={tasks} />}
      {internal && <InternalCard internal={internal} />}
    </>
  );
  const linked = (
    <Card $wide aria-labelledby="inquiries-title">
      <Stack $gap={300}>
        <CardTitle id="inquiries-title">연결된 질문과 건의</CardTitle>
        {inquiries.length > 0 ? (
          <List>
            {inquiries.map((inquiry) => (
              <ItemRow
                key={inquiry.id}
                icon={iconForum}
                title={inquiry.title}
                text={`#${inquiry.id} · ${inquiry.status}`}
                to={base(`/inquiries?id=${inquiry.id}`)}
                aside={<Icon icon={iconArrowForwardIos} size={16} />}
              />
            ))}
          </List>
        ) : (
          <EmptyState compact>연결된 질문과 건의가 없어요.</EmptyState>
        )}
      </Stack>
    </Card>
  );

  return (
    <>
      <TabTitle>{activity.title}</TabTitle>
      <Breadcrumbs
        items={[
          { label: '활동', to: base('/activities') },
          { label: activity.title },
        ]}
      />
      <Head activity={activity} inquiries={inquiries} />
      {isMobile ? (
        <>
          {history}
          {work}
          {scope}
          {plan}
          {linked}
          {surveys}
        </>
      ) : (
        <TwoColumn $aside="380px">
          <Stack>
            {history}
            {work}
            {linked}
          </Stack>
          <Stack>
            {plan}
            {scope}
            {surveys}
          </Stack>
        </TwoColumn>
      )}
    </>
  );
}

function Head({
  activity,
  inquiries,
}: Pick<DetailData, 'activity' | 'inquiries'>) {
  const council = useIsCouncil();
  const isMobile = useMobile();
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const toast = useToast();
  const meta: [KitIcon, ReactNode][] = [
    [iconGroups, `담당 ${activity.department?.name ?? '부서 없음'}`],
    [iconPerson, `담당자 ${nameOf(activity.owner)}`],
    [iconCalendarToday, `등록 ${formatFullDate(activity.registeredAt)}`],
  ];
  if (inquiries.length > 0)
    meta.push([
      iconLink,
      `연결 질의 ${inquiries
        .map(({ id, likes }) => `#${id}${likes > 0 ? ` · 공감 ${likes}` : ''}`)
        .join(', ')}`,
    ]);

  /** AGD-R3 */
  const onShare = async () => {
    // 받는 사람의 권한에 맞는 화면이 열리도록 공개된 활동은 방문자 주소를 보낸다.
    const path = `${activity.scope === '전체 공개' ? '' : '/work'}/activities/${activity.id}`;
    const url = new URL(path, window.location.origin).href;
    try {
      if (navigator.share) {
        await navigator.share({ title: activity.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast('링크를 복사했어요.');
    } catch (error) {
      // 공유 창을 닫은 것은 실패가 아니다.
      if (error instanceof DOMException && error.name === 'AbortError') return;
      toast('링크를 복사하지 못했어요.');
    }
  };

  return (
    <S.HeadCard as="header">
      <S.HeadMain>
        <S.Badges>
          <Badge theme={statusTone.activity[activity.status]}>
            {activity.status}
          </Badge>
          <ScopeBadge scope={activity.scope} />
          {numberOf(activity.id)}
        </S.Badges>
        <h1>{activity.title}</h1>
        {activity.description && <p>{activity.description}</p>}
        {isMobile && (
          <InfoList
            items={[
              [
                '담당',
                [activity.department?.name, activity.owner?.name]
                  .filter(Boolean)
                  .join(' · ') || '없음',
              ],
              ['등록일', formatFullDate(activity.registeredAt)],
              [
                '연결 질의',
                inquiries
                  .map(
                    ({ id, likes }) =>
                      `#${id}${likes > 0 ? ` · 공감 ${likes}` : ''}`,
                  )
                  .join(', '),
              ],
            ]}
          />
        )}
        {!isMobile && (
          <S.Meta>
            {meta.map(([icon, text], index) => (
              <li key={index}>
                <Icon icon={icon} size={16} />
                {text}
              </li>
            ))}
          </S.Meta>
        )}
      </S.HeadMain>
      {isMobile && council && (
        <NavMenu
          title="활동"
          items={[
            {
              icon: iconStylusNote,
              label: '활동 수정',
              onClick: () =>
                void navigate(`/work/activities/${activity.id}/edit`),
            },
            {
              icon: iconDelete,
              label: '활동 삭제',
              danger: true,
              onClick: () => setDeleting(true),
            },
          ]}
        />
      )}
      <NavActions>
        <IconButton
          theme="plain"
          icon={iconShare}
          label="공유"
          onClick={() => void onShare()}
        />
      </NavActions>
      {deleting && (
        <DeleteActivityDialog
          id={activity.id}
          onClose={() => setDeleting(false)}
        />
      )}
      <Actions>
        {council && !isMobile && (
          <ButtonLink to={`/work/activities/${activity.id}/edit`}>
            수정
          </ButtonLink>
        )}
        <Button
          leadingIcon={isMobile ? undefined : iconShare}
          onClick={() => void onShare()}
        >
          공유
        </Button>
        {council && activity.status !== '완료' && (
          <ButtonLink
            theme="accent"
            variant="primary"
            leadingIcon={isMobile ? undefined : iconPersonAdd}
            to={`/work/tasks/new?activity=${activity.id}`}
          >
            업무 배정
          </ButtonLink>
        )}
      </Actions>
    </S.HeadCard>
  );
}

const Actions = styled(S.HeadButtons)`
  @media (min-width: 601px) {
    gap: ${({ theme }) => theme.spacing[300]};
  }
`;

/* ---------- 추진 이력 ---------- */

const linkStyles = css`
  ${({ theme }) => buttonStyles(theme, { size: 'small' })}
`;
const HistoryLink = styled(Link)`
  ${linkStyles}
`;
const HistoryAnchor = styled.a`
  ${linkStyles}
`;

function LinkedPage({ link }: { link: NonNullable<ActivityHistory['link']> }) {
  const base = useBasePath();
  if (!link.url.startsWith('/'))
    return (
      <HistoryAnchor href={link.url} target="_blank" rel="noreferrer">
        {link.label}
      </HistoryAnchor>
    );
  // 방문자 주소로 적은 화면은 지금 모드의 화면으로 연다.
  const to = link.url.startsWith('/work') ? link.url : base(link.url);
  return <HistoryLink to={to}>{link.label}</HistoryLink>;
}

function HistoryCard({ activity }: { activity: ActivityDetail }) {
  const council = useIsCouncil();
  const revalidator = useRevalidator();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<ActivityHistory | null>(null);
  const { busy, error, setError, run } = useAction('이력을 지우지 못했어요.');
  // 예정된 이력은 맨 뒤에 온다. 날짜가 있는 마지막 이력이 현재 단계다.
  const current = activity.history.findLastIndex((item) => item.at);

  const onDelete = async (item: ActivityHistory) => {
    const ok = await run(async () => {
      await deleteHistory(activity.id, item.id);
      await revalidator.revalidate();
    });
    if (ok) setRemoving(null);
  };

  return (
    <Card $wide aria-labelledby="history-title">
      <Stack>
        <CardHead>
          <CardTitle id="history-title">추진 이력</CardTitle>
          {council && (
            <TextButton leadingIcon={iconAdd} onClick={() => setAdding(true)}>
              이력 추가
            </TextButton>
          )}
        </CardHead>
        {activity.history.length > 0 ? (
          <Timeline
            items={activity.history.map((item, index) => ({
              id: String(item.id),
              state: !item.at
                ? 'upcoming'
                : index === current
                  ? 'current'
                  : 'done',
              date: item.at ? (
                <time dateTime={item.at}>{formatShortDate(item.at)}</time>
              ) : (
                '예정'
              ),
              badge: item.kind,
              title: item.title,
              content: item.body,
              footer: item.link && <LinkedPage link={item.link} />,
              action: council && (
                <IconButton
                  theme="plain"
                  size="medium"
                  icon={iconDelete}
                  label={`${item.title} 이력 삭제`}
                  onClick={() => {
                    setError('');
                    setRemoving(item);
                  }}
                />
              ),
            }))}
          />
        ) : (
          <EmptyState compact>아직 추진 이력이 없어요.</EmptyState>
        )}
      </Stack>
      {adding && (
        <HistoryDialog activity={activity} onClose={() => setAdding(false)} />
      )}
      {removing && (
        <ConfirmDialog
          danger
          title="이력을 삭제할까요?"
          confirmLabel="삭제하기"
          busy={busy}
          error={error}
          onConfirm={() => void onDelete(removing)}
          onClose={() => setRemoving(null)}
        >
          삭제한 이력은 되돌릴 수 없어요.
        </ConfirmDialog>
      )}
    </Card>
  );
}

/** 이력 추가 (AGD-C4) */
function HistoryDialog({
  activity,
  onClose,
}: {
  activity: ActivityDetail;
  onClose: () => void;
}) {
  const revalidator = useRevalidator();
  const { busy, error, run } = useAction('이력을 추가하지 못했어요.');
  const [kind, setKind] = useState<HistoryKind>('협의');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [day, setDay] = useState(today());
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  const [tried, setTried] = useState(false);

  const trimmedUrl = url.trim();
  const linkError =
    Boolean(label.trim()) !== Boolean(trimmedUrl)
      ? '이름과 링크를 모두 적어 주세요.'
      : trimmedUrl && !/^(https?:\/\/|\/(?!\/))/i.test(trimmedUrl)
        ? 'https://로 시작하는 주소를 적어 주세요.'
        : '';

  const onSubmit = async () => {
    setTried(true);
    if (!title.trim() || linkError) return;
    const ok = await run(async () => {
      await addHistory(activity.id, {
        kind,
        title: title.trim(),
        body: body.trim(),
        // 오늘 적은 이력은 오늘 있었던 다른 이력 뒤에 온다.
        at: !day
          ? null
          : day === today()
            ? new Date().toISOString()
            : `${day}T12:00:00+09:00`,
        ...(trimmedUrl && { link: { label: label.trim(), url: trimmedUrl } }),
      });
      await revalidator.revalidate();
    });
    if (ok) onClose();
  };

  return (
    <Dialog
      title="이력 추가"
      submitLabel="추가하기"
      submitProps={{ disabled: busy }}
      error={error}
      onSubmit={() => void onSubmit()}
      onClose={onClose}
    >
      <FieldGroup label="유형">
        {() => (
          <FilterChips
            aria-label="유형"
            value={kind}
            onChange={setKind}
            items={historyKinds.map((value) => ({ value, label: value }))}
          />
        )}
      </FieldGroup>
      <TextField
        label="제목"
        required
        maxLength={60}
        value={title}
        error={tried && !title.trim() ? '제목을 적어 주세요.' : ''}
        onChange={(event) => setTitle(event.target.value)}
      />
      <TextField
        label="설명"
        maxLength={200}
        placeholder="바뀐 내용을 적어 주세요"
        value={body}
        onChange={(event) => setBody(event.target.value)}
      />
      <DateField
        label="추진 날짜"
        placeholder="예정"
        value={day}
        onChange={setDay}
        hint={
          day ? (
            <>
              비워 두면 예정으로 표시돼요.{' '}
              <TextButton size="small" onClick={() => setDay('')}>
                비우기
              </TextButton>
            </>
          ) : (
            '예정으로 표시돼요.'
          )
        }
      />
      <FieldRow $columns={2}>
        <TextField
          label="연결되는 정보"
          maxLength={40}
          placeholder="이름"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
        />
        <TextField
          label="링크"
          maxLength={2048}
          placeholder="https://"
          value={url}
          error={tried ? linkError : ''}
          onChange={(event) => setUrl(event.target.value)}
        />
      </FieldRow>
      {activity.scope === '전체 공개' && (
        <Note>전체 공개 활동이라 이력이 방문자에게도 보여요.</Note>
      )}
    </Dialog>
  );
}

/* ---------- 연결된 업무 · 내부 활동 맥락 ---------- */

function TasksCard({ tasks }: { tasks: Task[] }) {
  const done = tasks.filter((task) => task.status === '완료').length;
  return (
    <Card $wide aria-labelledby="tasks-title">
      <Stack $gap={300}>
        <CardHead>
          <CardTitle id="tasks-title">연결된 업무</CardTitle>
          {tasks.length > 0 && (
            <Note as="span">
              {done} / {tasks.length} 완료
            </Note>
          )}
        </CardHead>
        {tasks.length > 0 ? (
          <List>
            {tasks.map((task) => (
              <ItemRow
                key={task.id}
                icon={iconAssignment}
                title={task.title}
                text={nameOf(task.assignee, '담당자 없음')}
                to={`/work/tasks/${task.id}`}
                aside={
                  <Badge theme={statusTone.task[task.status]}>
                    {task.status}
                  </Badge>
                }
              />
            ))}
          </List>
        ) : (
          <EmptyState compact>연결된 업무가 없어요.</EmptyState>
        )}
      </Stack>
    </Card>
  );
}

/** 업무 채팅방으로 가는 링크와 업무 자료 (AGD-R4) */
function InternalCard({ internal }: { internal: InternalContext }) {
  if (internal.tasks.length === 0) return null;
  return (
    <Card $wide aria-labelledby="internal-title">
      <Stack $gap={300}>
        <CardHead>
          <CardTitle id="internal-title">내부 활동 맥락</CardTitle>
          <ScopeBadge scope="학생회" />
        </CardHead>
        <List>
          {internal.tasks.map((task) => (
            <ItemRow
              key={task.id}
              icon={iconChatBubble}
              title={`${task.title} 채팅방`}
              text="업무 채팅방"
              to={`/work/chat/${task.chatRoomId}`}
              aside={<Icon icon={iconArrowForwardIos} size={16} />}
            />
          ))}
          {internal.tasks.flatMap((task) =>
            (task.attachments ?? []).map((file) => (
              <FileRow
                key={`${task.id}-${file.id}`}
                file={file}
                text={`${task.title} 업무의 자료`}
              />
            )),
          )}
        </List>
      </Stack>
    </Card>
  );
}

/* ---------- 오른쪽 열 ---------- */

function PlanCard({
  title,
  plan,
}: {
  title: string;
  plan: ActivityPlan | null;
}) {
  const isMobile = useMobile();
  const rows: [string, ReactNode][] = plan
    ? [
        ['활동명', !isMobile && title],
        ['기간', plan.period],
        [
          '진행 방법',
          plan.steps.length > 0 && (
            <ul>
              {plan.steps.map((step, index) => (
                <li key={index}>
                  <strong>
                    {index + 1}. {step.title}
                  </strong>
                  {step.body && <small>{step.body}</small>}
                </li>
              ))}
            </ul>
          ),
        ],
        ['협조·허가', plan.cooperation],
        [
          '담당 인원',
          plan.staff.map(({ role, name }) => `${role} ${name}`).join('\n'),
        ],
        ['소요 비용', plan.cost],
        ['우려 사항', plan.concerns],
      ]
    : [];
  return (
    <Card aria-labelledby="plan-title">
      <Stack $gap={400}>
        <CardHead>
          <CardTitle id="plan-title">활동 계획서</CardTitle>
          {plan && (
            <Note as="span">
              {!isMobile && '작성 '}
              {plan.author}
              {plan.writtenAt && ` · ${formatShortDate(plan.writtenAt)}`}
            </Note>
          )}
        </CardHead>
        {plan ? (
          <S.PlanList>
            {rows
              .filter(([, value]) => value)
              .flatMap(([name, value]) => [
                <dt key={name}>{name}</dt>,
                <dd key={`${name}-value`}>{value}</dd>,
              ])}
          </S.PlanList>
        ) : (
          <EmptyState compact>아직 활동 계획서가 없어요.</EmptyState>
        )}
      </Stack>
    </Card>
  );
}

const scopeDescription: Record<ActivityScope, string> = {
  '전체 공개': '모든 유저가 추진 과정과 결과를 볼 수 있어요.',
  학생회: '학생회만 볼 수 있어요.',
};

/** 공개 범위 변경 (AGD-U1) */
function ScopeCard({ activity }: { activity: ActivityDetail }) {
  const revalidator = useRevalidator();
  const isMobile = useMobile();
  const note = <Note as="span">담당자만 바꿀 수 있어요.</Note>;
  const { busy, error, run } = useAction('공개 범위를 바꾸지 못했어요.');
  const onChange = (scope: ActivityScope) =>
    void run(async () => {
      await setActivityScope(activity.id, scope);
      await revalidator.revalidate();
    });
  return (
    <Card aria-labelledby="scope-title">
      <Stack $gap={400}>
        <CardHead>
          <CardTitle id="scope-title">공개 범위</CardTitle>
          {activity.owner && !isMobile && note}
        </CardHead>
        <Stack $gap={300} role="radiogroup" aria-labelledby="scope-title">
          {activityScopes.map((scope) => (
            <OptionCard
              key={scope}
              name="activity-scope"
              title={scope}
              description={scopeDescription[scope]}
              checked={activity.scope === scope}
              disabled={busy || !activity.canChangeScope}
              onChange={() => onChange(scope)}
            />
          ))}
        </Stack>
        {activity.owner && isMobile && note}
        {error && (
          <Banner theme="negative" role="alert">
            {error}
          </Banner>
        )}
      </Stack>
    </Card>
  );
}

function SurveysCard({ activity }: { activity: ActivityDetail }) {
  const council = useIsCouncil();
  const isMobile = useMobile();
  const pathOf = (id: number) =>
    council ? `/work/surveys/${id}/results` : `/surveys/${id}`;
  return (
    <Card aria-labelledby="surveys-title">
      <Stack $gap={300}>
        <CardTitle id="surveys-title">연결된 설문</CardTitle>
        {activity.surveys.length > 0 ? (
          <List>
            {activity.surveys.map((survey) => (
              <ItemRow
                key={survey.id}
                icon={iconAssignment}
                title={survey.title}
                text={
                  survey.closesAt && `${formatShortDate(survey.closesAt)} 마감`
                }
                to={isMobile ? pathOf(survey.id) : undefined}
                asideAction={!isMobile}
                aside={
                  isMobile ? (
                    <Icon icon={iconArrowForwardIos} size={16} />
                  ) : (
                    <TextButtonLink
                      size="small"
                      to={pathOf(survey.id)}
                      aria-label={`${survey.title} 바로가기`}
                    >
                      바로가기
                    </TextButtonLink>
                  )
                }
              />
            ))}
          </List>
        ) : (
          <EmptyState compact>연결된 설문이 없어요.</EmptyState>
        )}
      </Stack>
    </Card>
  );
}
