import { Badge } from '../../dimi-ui-kit/index.ts';
import { ListRow, ScopeBadge, statusTone } from '../../components/ui/index.ts';
import { formatShortDate } from '../../lib/date.ts';
import type { Activity } from './api.ts';

/** 활동 한 줄: 제목 · 상태 · 공개 범위, 담당 부서와 연계 정보, 등록일 */
export function ActivityRow({
  activity,
  to,
  linked = false,
  hideScope = false,
  headingLevel,
}: {
  activity: Activity;
  to: string;
  /** 연결된 질의·설문을 부서 옆에 적는다 (HOM-02 연계 정보) */
  linked?: boolean;
  hideScope?: boolean;
  headingLevel?: 2 | 3;
}) {
  const links = [
    activity.inquiryIds.length > 0 &&
      `연결 질의 ${activity.inquiryIds.map((id) => `#${id}`).join(', ')}`,
    activity.surveyIds.length > 0 && `연결 설문 ${activity.surveyIds.length}개`,
  ];
  return (
    <ListRow
      title={activity.title}
      to={to}
      headingLevel={headingLevel}
      badges={
        <>
          <Badge theme={statusTone.activity[activity.status]}>
            {activity.status}
          </Badge>
          {!hideScope && <ScopeBadge scope={activity.scope} />}
        </>
      }
      meta={[
        activity.department?.name ?? '담당 부서 없음',
        ...(linked ? links : []),
      ]
        .filter(Boolean)
        .join(' · ')}
      date={
        <time dateTime={activity.registeredAt}>
          {formatShortDate(activity.registeredAt)}
        </time>
      }
    />
  );
}
