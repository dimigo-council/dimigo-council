import { and, eq, gt, isNull, lte, type SQL } from 'drizzle-orm';
import { isCouncil, type Viewer } from '#/common/viewer';
import { surveys } from '#/db/schema/index';

/** Published surveys accepting responses at `now` (진행 중). */
export function openSurveys(now: Date): SQL | undefined {
  return and(
    eq(surveys.stage, 'published'),
    lte(surveys.opensAt, now),
    isNull(surveys.closedAt),
    gt(surveys.closesAt, now),
  );
}

/**
 * Surveys the viewer may see: students and signed-out visitors (`null`) see
 * published surveys from their 시작일 on, the council sees all of them.
 */
export function visibleSurveys(viewer: Viewer | null): SQL | undefined {
  if (viewer && isCouncil(viewer)) return undefined;
  return and(eq(surveys.stage, 'published'), lte(surveys.opensAt, new Date()));
}
