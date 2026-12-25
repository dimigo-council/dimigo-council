import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { and, eq, isNull, lte, notExists, sql } from 'drizzle-orm';
import { DatabaseService } from '#/db/database.service';
import { surveyParticipants, surveys, users } from '#/db/schema/index';
import { notify } from '#/notifications/notify';
import { eligibleUsers, openSurveys } from '../surveys.filters.ts';
import { notifySurveyClosed } from '../surveys.notifications.ts';

const DAY_MS = 86_400_000;

/**
 * Notifications that depend on the time. Each update marks the surveys it
 * takes, so a survey is notified once even when several servers run.
 */
@Injectable()
export class SurveysReminderService {
  constructor(private readonly database: DatabaseService) {}

  @Cron('0 * * * * *', { waitForCompletion: true })
  async sendDue(): Promise<void> {
    await this.notifyStarted();
    await this.notifyClosing();
    await this.notifyClosed();
  }

  async notifyStarted(now = new Date()): Promise<void> {
    await this.database.db.transaction(async (tx) => {
      const started = await tx
        .update(surveys)
        .set({ startNotifiedAt: now, savedAt: sql`${surveys.savedAt}` })
        .where(and(openSurveys(now), isNull(surveys.startNotifiedAt)))
        .returning();
      for (const survey of started)
        await notify(tx, {
          type: '설문 시작',
          to: eligibleUsers(survey),
          actorId: survey.ownerId,
          summary: `‘${survey.title}’ 설문이 시작되었어요.`,
          target: { type: 'survey', id: survey.id },
        });
    });
  }

  /** One day left. Surveys open for less than a day only get the start notification. */
  async notifyClosing(now = new Date()): Promise<void> {
    await this.database.db.transaction(async (tx) => {
      const closing = await tx
        .update(surveys)
        .set({ deadlineNotifiedAt: now, savedAt: sql`${surveys.savedAt}` })
        .where(
          and(
            openSurveys(now),
            isNull(surveys.deadlineNotifiedAt),
            lte(surveys.closesAt, new Date(now.getTime() + DAY_MS)),
            sql`${surveys.closesAt} - ${surveys.opensAt} > interval '1 day'`,
          ),
        )
        .returning();
      for (const survey of closing)
        await notify(tx, {
          type: '설문 마감 임박',
          to: and(
            eligibleUsers(survey),
            notExists(
              tx
                .select({ userId: surveyParticipants.userId })
                .from(surveyParticipants)
                .where(
                  and(
                    eq(surveyParticipants.surveyId, survey.id),
                    eq(surveyParticipants.userId, users.id),
                  ),
                ),
            ),
          )!,
          summary: `‘${survey.title}’ 설문의 마감이 하루 남았어요.`,
          target: { type: 'survey', id: survey.id },
        });
    });
  }

  /** Early closes are notified when they happen (SurveysService.setAccepting). */
  async notifyClosed(now = new Date()): Promise<void> {
    await this.database.db.transaction(async (tx) => {
      const closed = await tx
        .update(surveys)
        .set({ closedNotifiedAt: now, savedAt: sql`${surveys.savedAt}` })
        .where(
          and(
            eq(surveys.stage, 'published'),
            lte(surveys.closesAt, now),
            isNull(surveys.closedAt),
            isNull(surveys.closedNotifiedAt),
          ),
        )
        .returning();
      for (const survey of closed) await notifySurveyClosed(tx, survey, null);
    });
  }
}
