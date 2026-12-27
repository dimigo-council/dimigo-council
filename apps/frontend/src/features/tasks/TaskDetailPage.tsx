import { useState, type ReactNode } from 'react';
import {
  Link,
  useLoaderData,
  useNavigate,
  useRevalidator,
  type LoaderFunctionArgs,
} from 'react-router';
import { TabTitle } from '../../app/PageHeader.tsx';
import { Badge, Button, Icon, type KitIcon } from '../../dimi-ui-kit/index.ts';
import {
  iconCalendarMonth,
  iconCalendarToday,
  iconChatBubble,
  iconCheckCircle,
  iconGroups,
  iconPerson,
  iconPersonAdd,
} from '../../dimi-ui-kit/icons';
import {
  Breadcrumbs,
  ButtonLink,
  Buttons,
  Card,
  Stack,
  statusTone,
  TwoColumn,
} from '../../components/ui/index.ts';
import { formatFullDate } from '../../lib/date.ts';
import { nameOf, numberOf } from '../../lib/types.ts';
import * as S from '../activities/styles.ts';
import { TaskEditForm } from './TaskEditForm.tsx';
import {
  DeleteTaskDialog,
  FileSection,
  loadTask,
  LogSection,
  ReviewActions,
  ReviewBanner,
  SiblingSection,
  SurveySection,
  type TaskData,
} from './TaskParts.tsx';

export async function taskLoader({ params }: LoaderFunctionArgs) {
  return loadTask(params.taskId ?? '');
}

export function TaskDetailPage() {
  const data = useLoaderData<typeof taskLoader>();
  return <TaskPage key={data.task.id} data={data} />;
}

/** 업무 상세 (TSK-R2) */
function TaskPage({ data }: { data: TaskData }) {
  const { task } = data;
  const revalidator = useRevalidator();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const part = { data, onChanged: () => revalidator.revalidate() };

  return (
    <>
      <TabTitle>{task.title}</TabTitle>
      <Breadcrumbs
        items={[{ label: '업무', to: '/work/tasks' }, { label: task.title }]}
      />
      <ReviewBanner task={task} />
      {editing ? (
        <Card $wide>
          <TaskEditForm
            task={task}
            onSaved={async () => {
              await part.onChanged();
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
            onDelete={() => setDeleting(true)}
          />
        </Card>
      ) : (
        <S.HeadCard as="header">
          <TaskHead data={data} />
          <Buttons>
            {task.chatRoomId && (
              <ButtonLink
                leadingIcon={iconChatBubble}
                to={`/work/chat/${task.chatRoomId}`}
              >
                채팅 열기
              </ButtonLink>
            )}
            <Button onClick={() => setEditing(true)}>수정</Button>
            <ReviewActions {...part} />
          </Buttons>
        </S.HeadCard>
      )}
      <TwoColumn $aside="380px">
        <LogSection {...part} />
        <Stack>
          <SiblingSection data={data} />
          <FileSection {...part} />
          <SurveySection data={data} />
        </Stack>
      </TwoColumn>
      {deleting && (
        <DeleteTaskDialog
          task={task}
          onDeleted={() => navigate('/work/tasks', { replace: true })}
          onClose={() => setDeleting(false)}
        />
      )}
    </>
  );
}

function TaskHead({ data: { task } }: { data: TaskData }) {
  const meta: [KitIcon, ReactNode][] = [
    [iconGroups, `담당 부서 ${task.department?.name ?? '없음'}`],
    [iconPerson, `담당자 ${nameOf(task.assignee)}`],
    [iconPersonAdd, `배정자 ${nameOf(task.assigner)}`],
    [iconCheckCircle, `검토자 ${nameOf(task.reviewer)}`],
    [iconCalendarMonth, `시작 ${formatFullDate(task.startAt)}`],
    [iconCalendarToday, `마감 ${formatFullDate(task.dueAt)}`],
  ];
  return (
    <S.HeadMain>
      <S.Badges>
        <Badge theme={statusTone.task[task.status]}>{task.status}</Badge>
        {task.activity && (
          <Link to={`/work/activities/${task.activity.id}`}>
            활동 {numberOf(task.activity.id)} {task.activity.title}
          </Link>
        )}
        {task.tag}
      </S.Badges>
      <h1>{task.title}</h1>
      {task.description && <p>{task.description}</p>}
      <S.Meta>
        {meta.map(([icon, text], index) => (
          <li key={index}>
            <Icon icon={icon} size={16} />
            {text}
          </li>
        ))}
      </S.Meta>
    </S.HeadMain>
  );
}
