import { Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  isNull,
  lte,
  ne,
  notExists,
  type SQL,
} from 'drizzle-orm';
import { CalendarService } from '#/calendar/providers/calendar.service';
import { addDays, startOfSeoulMonth, todayInSeoul } from '#/common/dates';
import { loadPeople, refOf } from '#/common/people';
import type { Viewer } from '#/common/viewer';
import { DatabaseService } from '#/db/database.service';
import {
  activities,
  chatMembers,
  chatMentions,
  chatMessages,
  inquiries,
  surveyParticipants,
  surveys,
  tasks,
} from '#/db/schema/index';
import { openSurveys } from '#/surveys/surveys.filters';
import { isEligible } from '#/surveys/surveys.policy';

const DAY_MS = 86_400_000;
/** How many items of each kind 내 협업 요약 lists; the totals count all of them. */
const COLLABORATION_ITEMS = 5;

/**
 * 홈 (기능 명세서 5.2) counts. The lists on the home screens come from the list
 * endpoints with filters (for example `GET /activities?hideOnHold=true`).
 */
@Injectable()
export class HomeService {
  constructor(
    private readonly database: DatabaseService,
    private readonly calendar: CalendarService,
  ) {}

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

  /** HOM-08 내 협업 요약 */
  private async collaboration(viewer: Viewer) {
    const toReview = and(
      eq(tasks.reviewerId, viewer.id),
      eq(tasks.status, '검토 요청'),
    );
    const unreadMention = and(
      eq(chatMentions.userId, viewer.id),
      gt(chatMessages.id, chatMembers.lastReadMessageId),
      isNull(chatMessages.deletedAt),
    );
    const inOwnRooms = and(
      eq(chatMembers.roomId, chatMessages.roomId),
      eq(chatMembers.userId, viewer.id),
    );
    const [mentions, [{ mentionCount }], todayEvents, reviews, reviewCount] =
      await Promise.all([
        this.db
          .select({
            id: chatMessages.id,
            roomId: chatMessages.roomId,
            authorId: chatMessages.authorId,
            text: chatMessages.text,
            sentAt: chatMessages.createdAt,
          })
          .from(chatMentions)
          .innerJoin(chatMessages, eq(chatMessages.id, chatMentions.messageId))
          .innerJoin(chatMembers, inOwnRooms)
          .where(unreadMention)
          .orderBy(desc(chatMessages.id))
          .limit(COLLABORATION_ITEMS),
        this.db
          .select({ mentionCount: count() })
          .from(chatMentions)
          .innerJoin(chatMessages, eq(chatMessages.id, chatMentions.messageId))
          .innerJoin(chatMembers, inOwnRooms)
          .where(unreadMention),
        this.calendar.today(viewer),
        this.db
          .select({ id: tasks.id, title: tasks.title, dueAt: tasks.dueAt })
          .from(tasks)
          .where(toReview)
          .orderBy(asc(tasks.dueAt), asc(tasks.id))
          .limit(COLLABORATION_ITEMS),
        this.countRows(tasks, toReview),
      ]);
    const people = await loadPeople(
      this.db,
      mentions.map((mention) => mention.authorId),
    );
    return {
      unreadMentions: {
        total: mentionCount,
        items: mentions.map(({ authorId, ...mention }) => ({
          ...mention,
          author: refOf(people, authorId),
        })),
      },
      todayEvents,
      tasksToReview: { total: reviewCount, items: reviews },
    };
  }

  /** HOM-05, HOM-06, HOM-08 */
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
      collaboration,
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
      this.collaboration(viewer),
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
      collaboration,
    };
  }
}
