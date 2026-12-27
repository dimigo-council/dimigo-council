import { useState } from 'react';
import {
  Card,
  CardHead,
  CardTitle,
  EmptyState,
  FilterChips,
  List,
  MoreLink,
  Stack,
} from '../../components/ui/index.ts';
import { useMobile } from '../../lib/useMobile.ts';
import type { Activity } from './api.ts';
import { ActivityRow } from './ActivityRow.tsx';

/** 보류는 랜딩과 홈에 보이지 않는다 (LND-02, HOM-02). */
const filters = ['전체', '검토 중', '추진 중', '완료'] as const;
type Filter = (typeof filters)[number];

const LIMIT = 5;
const MOBILE_LIMIT = 3;

/** 홈·랜딩의 활동 추진 현황 */
export function ActivityStatusCard({
  activities,
  base,
  landing = false,
}: {
  activities: Activity[];
  /** 활동 화면의 주소: /activities, /work/activities */
  base: string;
  landing?: boolean;
}) {
  const isMobile = useMobile();
  const [filter, setFilter] = useState<Filter>('전체');
  const shown = activities
    .filter((item) => filter === '전체' || item.status === filter)
    .slice(0, isMobile ? MOBILE_LIMIT : LIMIT);

  return (
    <Card aria-labelledby="activity-status-title">
      <Stack $gap={300}>
        <CardHead>
          <CardTitle id="activity-status-title">활동 추진 현황</CardTitle>
          <MoreLink
            to={base}
            size={landing ? 'medium' : 'small'}
            aria-label={`활동 ${landing ? '전체 보기' : '더보기'}`}
          >
            {landing ? '전체 보기' : '더보기'}
          </MoreLink>
        </CardHead>
        <FilterChips
          aria-label="활동 상태"
          value={filter}
          onChange={setFilter}
          items={filters.map((value) => ({ value, label: value }))}
        />
        {shown.length > 0 ? (
          <List>
            {shown.map((activity) => (
              <ActivityRow
                key={activity.id}
                activity={activity}
                to={`${base}/${activity.id}`}
                linked={!landing}
                // 방문자에게는 공개된 활동만 보이므로 좁은 화면에서는 적지 않는다.
                hideScope={isMobile && base === '/activities'}
              />
            ))}
          </List>
        ) : (
          <EmptyState compact>
            {filter === '전체'
              ? '아직 등록된 활동이 없어요.'
              : `${filter}인 활동이 없어요.`}
          </EmptyState>
        )}
      </Stack>
    </Card>
  );
}
