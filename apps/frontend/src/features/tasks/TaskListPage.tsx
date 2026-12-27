import { useLoaderData } from 'react-router';
import { PageHeader } from '../../app/PageHeader.tsx';
import { useSession } from '../../app/session.ts';
import { Badge, Icon } from '../../dimi-ui-kit/index.ts';
import { iconAdd, iconCalendarToday } from '../../dimi-ui-kit/icons';
import {
  ButtonLink,
  Card,
  ChipSelect,
  FilterChips,
  PersonAvatar,
  RowLink,
} from '../../components/ui/index.ts';
import { dayDiff, formatShortDate } from '../../lib/date.ts';
import { nameOf, numberOf } from '../../lib/types.ts';
import { useQueryOption, useQueryParams } from '../../lib/useParams.ts';
import { listDepartments } from '../members/api.ts';
import { isDue, listTasks, tagOf, taskStatuses, type Task } from './api.ts';
import * as S from './styles.ts';

export async function taskListLoader() {
  const [tasks, departments] = await Promise.all([
    listTasks(),
    listDepartments(),
  ]);
  return { tasks, departments };
}

/** 업무 보드 (TSK-R1) */
export function TaskListPage() {
  const { tasks, departments } = useLoaderData<typeof taskListLoader>();
  const session = useSession();
  const [view, setView] = useQueryOption('view', ['mine', 'all'], 'mine');
  const [params, setParams] = useQueryParams();
  const department = Number(params.get('department')) || null;
  const activity = Number(params.get('activity')) || null;

  const activities = [
    ...new Map(
      tasks.flatMap((task) =>
        task.activity ? [[task.activity.id, task.activity] as const] : [],
      ),
    ).values(),
  ].sort((a, b) => b.id - a.id);
  const visible = tasks.filter(
    (task) =>
      (view === 'all' || task.assignee?.id === session.id) &&
      (!department || task.department?.id === department) &&
      (!activity || task.activity?.id === activity),
  );

  return (
    <>
      <PageHeader
        title="업무"
        actions={
          <ButtonLink
            theme="accent"
            variant="primary"
            leadingIcon={iconAdd}
            to="/work/tasks/new"
          >
            업무 추가
          </ButtonLink>
        }
      />
      <S.Toolbar>
        <FilterChips
          aria-label="업무 보기"
          value={view}
          onChange={setView}
          items={[
            { value: 'mine', label: '내 업무' },
            { value: 'all', label: '전체 업무' },
          ]}
        />
        <ChipSelect
          aria-label="부서"
          value={department ?? ''}
          onChange={(event) =>
            setParams({ department: event.target.value || null })
          }
        >
          <option value="">부서 전체</option>
          {departments.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </ChipSelect>
        <ChipSelect
          aria-label="활동"
          value={activity ?? ''}
          onChange={(event) =>
            setParams({ activity: event.target.value || null })
          }
        >
          <option value="">활동 전체</option>
          {activities.map((item) => (
            <option key={item.id} value={item.id}>
              {numberOf(item.id)} {item.title}
            </option>
          ))}
        </ChipSelect>
      </S.Toolbar>
      <Card>
        <S.Board>
          {taskStatuses.map((status) => {
            const column = visible.filter((task) => task.status === status);
            return (
              <S.Column key={status} aria-label={status}>
                <S.ColumnTitle $status={status}>
                  {status}
                  <span>{column.length}</span>
                </S.ColumnTitle>
                {column.length > 0 ? (
                  <S.Cards>
                    {column.map((task) => (
                      <TaskCard key={task.id} task={task} />
                    ))}
                  </S.Cards>
                ) : (
                  <S.EmptyColumn>업무가 없어요.</S.EmptyColumn>
                )}
              </S.Column>
            );
          })}
        </S.Board>
      </Card>
    </>
  );
}

function TaskCard({ task }: { task: Task }) {
  const tag = tagOf(task);
  const isToday =
    task.status !== '완료' && dayDiff(Date.now(), task.dueAt) === 0;
  return (
    <S.TaskCard $done={task.status === '완료'}>
      {tag && (
        <div>
          <Badge size="small">{tag}</Badge>
        </div>
      )}
      <h3>
        <RowLink to={`/work/tasks/${task.id}`}>{task.title}</RowLink>
      </h3>
      <S.CardFoot $due={isDue(task)}>
        <Icon icon={iconCalendarToday} size={16} />
        {isToday ? '오늘' : formatShortDate(task.dueAt)} 마감
        {task.assignee && (
          <PersonAvatar name={nameOf(task.assignee, '담당자')} />
        )}
      </S.CardFoot>
    </S.TaskCard>
  );
}
