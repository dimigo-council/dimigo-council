import type { Tx } from '#/db/database.service';
import type { surveys } from '#/db/schema/index';
import { notify } from '#/notifications/notify';

type SurveyRef = Pick<typeof surveys.$inferSelect, 'id' | 'title' | 'ownerId'>;

/** Tells whoever made the survey that it closed, unless they closed it themselves. */
export function notifySurveyClosed(
  tx: Tx,
  survey: SurveyRef,
  actorId: string | null,
): Promise<void> {
  return notify(tx, {
    type: '설문 마감',
    to: survey.ownerId ? [survey.ownerId] : [],
    actorId,
    summary: `‘${survey.title}’ 설문이 마감되었어요.`,
    target: { type: 'surveyResults', id: survey.id },
  });
}
