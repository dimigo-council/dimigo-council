import {
  and,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lte,
  sql,
  type SQL,
} from 'drizzle-orm';
import { isCouncil, type Viewer } from '#/common/viewer';
import { surveyResponses, surveys, users } from '#/db/schema/index';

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
 * Surveys the viewer may see: visitors, signed out included (`null`), see
 * published surveys from their 시작일 on, the council sees all of them.
 */
export function visibleSurveys(viewer: Viewer | null): SQL | undefined {
  if (viewer && isCouncil(viewer)) return undefined;
  return and(eq(surveys.stage, 'published'), lte(surveys.opensAt, new Date()));
}

/** Users who can respond to a survey: the SQL form of isEligible in surveys.policy.ts. */
export function eligibleUsers(survey: {
  grades: number[];
  collectsClass: boolean;
}): SQL {
  return and(
    isNotNull(users.onboardingCompletedAt),
    [1, 2, 3].every((grade) => survey.grades.includes(grade))
      ? undefined
      : inArray(users.grade, survey.grades),
    survey.collectsClass
      ? and(isNotNull(users.grade), isNotNull(users.class))
      : undefined,
  )!;
}

/** 참여율 of each survey row, for sorting a list. */
export const participationOrder = sql`(
  SELECT count(*) FROM ${surveyResponses}
  WHERE ${surveyResponses.surveyId} = ${surveys.id}
)::float / nullif((
  SELECT count(*) FROM ${users}
  WHERE ${users.onboardingCompletedAt} IS NOT NULL
    AND (${surveys.grades} @> ARRAY[1, 2, 3] OR ${users.grade} = ANY(${surveys.grades}))
    AND (NOT ${surveys.collectsClass} OR (${users.grade} IS NOT NULL AND ${users.class} IS NOT NULL))
), 0)`;
