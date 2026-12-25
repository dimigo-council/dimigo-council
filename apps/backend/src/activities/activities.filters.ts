import { eq, type SQL } from 'drizzle-orm';
import { isCouncil, type Viewer } from '#/common/viewer';
import { activities } from '#/db/schema/index';

/** The SQL form of canViewActivity in activities.policy.ts. */
export function visibleActivities(viewer: Viewer): SQL | undefined {
  return isCouncil(viewer) ? undefined : eq(activities.scope, '전체 공개');
}
