import { useLoaderData } from 'react-router';
import { PageHeader } from '../../app/PageHeader.tsx';
import { useBasePath, useIsCouncil } from '../../app/mode.ts';
import { iconAdd } from '../../dimi-ui-kit/icons';
import {
  ButtonLink,
  Card,
  DraftCard,
  EmptyState,
  FilterChips,
  FloatingButton,
  List,
} from '../../components/ui/index.ts';
import { formatShortDate } from '../../lib/date.ts';
import { useMobile } from '../../lib/useMobile.ts';
import { useQueryOption } from '../../lib/useParams.ts';
import { ActivityRow } from './ActivityRow.tsx';
import {
  activityStatuses,
  getActivityDraft,
  listActivities,
  type ActivityDraft,
} from './api.ts';

export async function activityListLoader() {
  return {
    activities: await listActivities({ mode: 'visitor' }),
    draft: null as ActivityDraft | null,
  };
}

/** 임시 저장한 활동이 있으면 불러오기 버튼을 보여준다 (AGD-C2). */
export async function councilActivityListLoader() {
  const [activities, draft] = await Promise.all([
    listActivities(),
    getActivityDraft(),
  ]);
  return { activities, draft };
}

const filters = ['전체', ...activityStatuses] as const;

/** 활동 조회 (AGD-R1) */
export function ActivityListPage() {
  const { activities, draft } = useLoaderData<typeof activityListLoader>();
  const council = useIsCouncil();
  const isMobile = useMobile();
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
          council &&
          !isMobile && (
            <>
              {draft && (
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
      {isMobile && draft && (
        <DraftCard
          title="임시 저장한 활동이 있어요"
          text={`${draft.data.title || '제목 없음'} · ${formatShortDate(draft.savedAt)} 저장`}
          action={
            <ButtonLink size="small" to="/work/activities/new?draft">
              불러오기
            </ButtonLink>
          }
        />
      )}
      {council && (
        <FloatingButton label="활동 등록" to="/work/activities/new" />
      )}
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
