import { Injectable } from '@nestjs/common';
import { and, count, eq, gte, lte, ne, notExists, type SQL } from 'drizzle-orm';
import { addDays, startOfSeoulMonth, todayInSeoul } from '#/common/dates';
import type { Viewer } from '#/common/viewer';
import { DatabaseService } from '#/db/database.service';
import {
  activities,
  inquiries,
  surveyParticipants,
  surveys,
  tasks,
} from '#/db/schema/index';
import { openSurveys } from '#/surveys/surveys.filters';
import { isEligible } from '#/surveys/surveys.policy';

const DAY_MS = 86_400_000;

/**
 * 홈 (기능 명세서 4장) counts. The lists on the home screens come from the list
 * endpoints with filters (for example `GET /activities?hideOnHold=true`).
 */
@Injectable()
export class HomeService {
  constructor(private readonly database: DatabaseService) {}

  private get db(): DatabaseService['db'] {
    return this.database.db;
  }

  private async countRows(
    table: typeof tasks | typeof inquiries | typeof surveys | typeof activities,
    where: SQL | undefined,
  ): Promise<number> {
    const [{ total }] = await this.db
      .select({ total: count() })
      .from(table)
      .where(where);
    return total;
  }

  /** HOM-01: surveys the viewer can still answer, and their inquiries that got an answer. */
  async student(viewer: Viewer) {
    const now = new Date();
    const [candidates, answered] = await Promise.all([
      this.db
        .select({
          grades: surveys.grades,
          collectsClass: surveys.collectsClass,
        })
        .from(surveys)
        .where(
          and(
            openSurveys(now),
            notExists(
              this.db
                .select({ surveyId: surveyParticipants.surveyId })
                .from(surveyParticipants)
                .where(
                  and(
                    eq(surveyParticipants.surveyId, surveys.id),
                    eq(surveyParticipants.userId, viewer.id),
                  ),
                ),
            ),
          ),
        ),
      this.countRows(
        inquiries,
        and(
          eq(inquiries.authorId, viewer.id),
          eq(inquiries.status, '답변 완료'),
        ),
      ),
    ]);
    return {
      name: viewer.name,
      openSurveyCount: candidates.filter((survey) => isEligible(viewer, survey))
        .length,
      answeredInquiryCount: answered,
    };
  }

  /** HOM-05, HOM-06 */
  async council(viewer: Viewer) {
    const now = new Date();
    const today = todayInSeoul(now);
    const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
    const myOpenTasks = and(
      eq(tasks.assigneeId, viewer.id),
      ne(tasks.status, '완료'),
    );
    const [
      checkToday,
      dueToday,
      myTasks,
      pendingInquiries,
      newInquiries,
      openSurveyCount,
      startedThisWeek,
      activeActivities,
      completedThisMonth,
    ] = await Promise.all([
      // 오늘 확인할 업무: open tasks due within three days, overdue included (frontend rule).
      this.countRows(
        tasks,
        and(myOpenTasks, lte(tasks.dueAt, addDays(today, 3))),
      ),
      this.countRows(tasks, and(myOpenTasks, eq(tasks.dueAt, today))),
      this.countRows(tasks, myOpenTasks),
      this.countRows(inquiries, eq(inquiries.status, '접수')),
      this.countRows(
        inquiries,
        and(eq(inquiries.status, '접수'), gte(inquiries.createdAt, weekAgo)),
      ),
      this.countRows(surveys, openSurveys(now)),
      this.countRows(
        surveys,
        and(openSurveys(now), gte(surveys.opensAt, weekAgo)),
      ),
      this.countRows(activities, eq(activities.status, '추진 중')),
      this.countRows(
        activities,
        and(
          eq(activities.status, '완료'),
          gte(activities.completedAt, startOfSeoulMonth(now)),
        ),
      ),
    ]);
    return {
      name: viewer.name,
      summary: { checkToday, newInquiries },
      metrics: {
        openSurveys: { value: openSurveyCount, startedThisWeek },
        pendingInquiries: {
          value: pendingInquiries,
          receivedLast7Days: newInquiries,
        },
        activeActivities: { value: activeActivities, completedThisMonth },
        myTasks: { value: myTasks, dueToday },
      },
    };
  }
}
