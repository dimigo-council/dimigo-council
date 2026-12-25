import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, count, desc, eq, inArray, isNull } from 'drizzle-orm';
import { visibleActivities } from '#/activities/activities.filters';
import { visibleEvents } from '#/calendar/calendar.filters';
import { offsetOf, pageOf, type Page } from '#/common/pagination';
import { isAdmin, isCouncil, type Viewer } from '#/common/viewer';
import { DatabaseService, type Db } from '#/db/database.service';
import {
  activities,
  activityRecords,
  calendarEvents,
  chatMembers,
  chatMessages,
  inquiries,
  notificationFeatures,
  notificationOptOuts,
  notifications,
  surveys,
  tasks,
  type NotificationFeature,
  type NotificationTarget,
} from '#/db/schema/index';
import { visibleInquiries } from '#/inquiries/inquiries.filters';
import { visibleSurveys } from '#/surveys/surveys.filters';
import type {
  NotificationListQuery,
  PreferenceDto,
} from '../dto/notifications.dto.ts';

export interface NotificationView {
  id: number;
  feature: NotificationFeature;
  type: string;
  /** Null when the viewer can no longer see the item. */
  summary: string | null;
  /** What to open. Null when the viewer can no longer see it. */
  target: {
    type: NotificationTarget;
    id: number | string | null;
    /** The 채팅방 of a chatMessage. */
    roomId?: number;
  } | null;
  read: boolean;
  at: Date;
}

export interface NotificationPage extends Page<NotificationView> {
  /** All unread notifications, whichever filter is on. */
  unreadCount: number;
}

/** Notifications a 방문자 can get. */
const visitorFeatures: readonly NotificationFeature[] = [
  '설문',
  '질문과 건의',
  '활동 기록',
];

type NotificationRow = typeof notifications.$inferSelect;

@Injectable()
export class NotificationsService {
  constructor(private readonly database: DatabaseService) {}

  private get db(): Db {
    return this.database.db;
  }

  /** NTF-R1 */
  async list(
    viewer: Viewer,
    query: NotificationListQuery,
  ): Promise<NotificationPage> {
    const mine = eq(notifications.userId, viewer.id);
    const unread = and(mine, isNull(notifications.readAt));
    const where = query.unread ? unread : mine;
    const [rows, [{ total }], [{ unreadCount }]] = await Promise.all([
      this.db
        .select()
        .from(notifications)
        .where(where)
        .orderBy(desc(notifications.id))
        .limit(query.pageSize)
        .offset(offsetOf(query)),
      this.db.select({ total: count() }).from(notifications).where(where),
      this.db
        .select({ unreadCount: count() })
        .from(notifications)
        .where(unread),
    ]);
    const targets = await this.visibleTargets(viewer, rows);
    const items = rows.map((row): NotificationView => {
      const target = targets.get(row.id) ?? null;
      return {
        id: row.id,
        feature: row.feature,
        type: row.type,
        summary: target && row.summary,
        target,
        read: row.readAt !== null,
        at: row.createdAt,
      };
    });
    return { ...pageOf(items, total, query), unreadCount };
  }

  /** Checks each notification's item with the viewer's permissions as they are now. */
  private async visibleTargets(
    viewer: Viewer,
    rows: NotificationRow[],
  ): Promise<Map<number, NonNullable<NotificationView['target']>>> {
    const council = isCouncil(viewer);
    const idsOf = (...types: NotificationTarget[]) =>
      rows
        .filter((row) => types.includes(row.targetType))
        .map((row) => Number(row.targetId));
    const find = async (
      table:
        | typeof activities
        | typeof tasks
        | typeof surveys
        | typeof inquiries
        | typeof calendarEvents,
      ids: number[],
      visible: Parameters<typeof and>[0],
    ) => {
      if (ids.length === 0) return new Set<number>();
      const found = await this.db
        .select({ id: table.id })
        .from(table)
        .where(and(inArray(table.id, ids), visible));
      return new Set(found.map((row) => row.id));
    };
    const messageIds = council ? idsOf('chatMessage') : [];
    const recordIds = rows.flatMap((row) =>
      row.targetType === 'record' && row.targetId ? [row.targetId] : [],
    );
    const [
      activityIds,
      taskIds,
      surveyIds,
      inquiryIds,
      eventIds,
      messages,
      records,
    ] = await Promise.all([
      find(activities, idsOf('activity'), visibleActivities(viewer)),
      find(tasks, council ? idsOf('task') : [], undefined),
      find(surveys, idsOf('survey', 'surveyResults'), visibleSurveys(viewer)),
      find(inquiries, idsOf('inquiry'), visibleInquiries(viewer)),
      find(
        calendarEvents,
        council ? idsOf('event') : [],
        visibleEvents(this.db, viewer),
      ),
      messageIds.length === 0
        ? Promise.resolve([])
        : this.db
            .select({ id: chatMessages.id, roomId: chatMessages.roomId })
            .from(chatMessages)
            .where(
              and(
                inArray(chatMessages.id, messageIds),
                isNull(chatMessages.deletedAt),
                isAdmin(viewer)
                  ? undefined
                  : inArray(
                      chatMessages.roomId,
                      this.db
                        .select({ roomId: chatMembers.roomId })
                        .from(chatMembers)
                        .where(eq(chatMembers.userId, viewer.id)),
                    ),
              ),
            ),
      recordIds.length === 0
        ? Promise.resolve([])
        : this.db
            .select({ id: activityRecords.id })
            .from(activityRecords)
            .where(inArray(activityRecords.id, recordIds)),
    ]);
    const roomOf = new Map(messages.map((row) => [row.id, row.roomId]));
    const recordSet = new Set(records.map((row) => row.id));
    const result = new Map<number, NonNullable<NotificationView['target']>>();
    for (const { id: rowId, targetType: type, targetId } of rows) {
      const id = Number(targetId);
      const roomId = roomOf.get(id);
      switch (type) {
        case 'record':
          if (targetId && recordSet.has(targetId))
            result.set(rowId, { type, id: targetId });
          break;
        case 'calendar':
          if (council) result.set(rowId, { type, id: null });
          break;
        case 'chatMessage':
          if (roomId !== undefined) result.set(rowId, { type, id, roomId });
          break;
        default: {
          const visible = {
            activity: activityIds,
            task: taskIds,
            survey: surveyIds,
            surveyResults: council ? surveyIds : new Set<number>(),
            inquiry: inquiryIds,
            event: eventIds,
          }[type];
          if (visible.has(id)) result.set(rowId, { type, id });
        }
      }
    }
    return result;
  }

  async markRead(viewer: Viewer, id: number): Promise<void> {
    const updated = await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.id, id),
          eq(notifications.userId, viewer.id),
          isNull(notifications.readAt),
        ),
      )
      .returning({ id: notifications.id });
    if (updated.length > 0) return;
    const [row] = await this.db
      .select({ id: notifications.id })
      .from(notifications)
      .where(and(eq(notifications.id, id), eq(notifications.userId, viewer.id)))
      .limit(1);
    if (!row) throw new NotFoundException('Notification not found');
  }

  /** NTF-U1: only the features the viewer can be notified about. */
  async preferences(viewer: Viewer): Promise<PreferenceDto[]> {
    const off = await this.db
      .select({ feature: notificationOptOuts.feature })
      .from(notificationOptOuts)
      .where(eq(notificationOptOuts.userId, viewer.id));
    const disabled = new Set(off.map((row) => row.feature));
    return this.featuresOf(viewer).map((feature) => ({
      feature,
      enabled: !disabled.has(feature),
    }));
  }

  private featuresOf(viewer: Viewer): readonly NotificationFeature[] {
    return isCouncil(viewer) ? notificationFeatures : visitorFeatures;
  }

  async setPreference(
    viewer: Viewer,
    { feature, enabled }: PreferenceDto,
  ): Promise<PreferenceDto[]> {
    if (!this.featuresOf(viewer).includes(feature))
      throw new BadRequestException('You do not get these notifications');
    if (enabled)
      await this.db
        .delete(notificationOptOuts)
        .where(
          and(
            eq(notificationOptOuts.userId, viewer.id),
            eq(notificationOptOuts.feature, feature),
          ),
        );
    else
      await this.db
        .insert(notificationOptOuts)
        .values({ userId: viewer.id, feature })
        .onConflictDoNothing();
    return this.preferences(viewer);
  }
}
