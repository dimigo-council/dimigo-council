import { useLoaderData } from 'react-router';
import { PageHeader } from '../../app/PageHeader.tsx';
import { useBasePath, useIsCouncil } from '../../app/mode.ts';
import { iconAdd } from '../../dimi-ui-kit/icons';
import {
  ButtonLink,
  Card,
  EmptyState,
  FilterChips,
  List,
} from '../../components/ui/index.ts';
import { useQueryOption } from '../../lib/useParams.ts';
import { ActivityRow } from './ActivityRow.tsx';
import { activityStatuses, getActivityDraft, listActivities } from './api.ts';

export async function activityListLoader() {
  return {
    activities: await listActivities({ mode: 'visitor' }),
    hasDraft: false,
  };
}

/** 임시 저장한 활동이 있으면 불러오기 버튼을 보여준다 (AGD-C2). */
export async function councilActivityListLoader() {
  const [activities, draft] = await Promise.all([
    listActivities(),
    getActivityDraft(),
  ]);
  return { activities, hasDraft: draft !== null };
}

const filters = ['전체', ...activityStatuses] as const;

/** 활동 조회 (AGD-R1) */
export function ActivityListPage() {
  const { activities, hasDraft } = useLoaderData<typeof activityListLoader>();
  const council = useIsCouncil();
  const base = useBasePath();
  const [filter, setFilter] = useQueryOption('status', filters, '전체');
  const visible = activities.filter(
    (activity) => filter === '전체' || activity.status === filter,
  );

  return (
    <>
      <PageHeader
        title="활동"
        actions={
          council && (
            <>
              {hasDraft && (
                <ButtonLink to="/work/activities/new?draft">
                  불러오기
                </ButtonLink>
              )}
              <ButtonLink
                theme="accent"
                variant="primary"
                leadingIcon={iconAdd}
                to="/work/activities/new"
              >
                활동 등록
              </ButtonLink>
            </>
          )
        }
      />
      <FilterChips
        aria-label="활동 상태"
        value={filter}
        onChange={setFilter}
        items={filters.map((value) => ({ value, label: value }))}
      />
      <Card>
        {visible.length > 0 ? (
          <List aria-label="활동 목록">
            {visible.map((activity) => (
              <ActivityRow
                key={activity.id}
                activity={activity}
                to={base(`/activities/${activity.id}`)}
                headingLevel={2}
              />
            ))}
          </List>
        ) : (
          <EmptyState>
            {filter === '전체'
              ? '아직 등록된 활동이 없어요.'
              : `${filter}인 활동이 없어요.`}
          </EmptyState>
        )}
      </Card>
    </>
  );
}
