import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  and,
  asc,
  eq,
  gte,
  gt,
  inArray,
  isNotNull,
  lt,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { mapPgError, PG_FOREIGN_KEY_VIOLATION } from '#/common/database-errors';
import { startOfDay, startOfNextDay, todayInSeoul } from '#/common/dates';
import {
  councilMembers,
  departmentIdOf,
  type DepartmentRef,
  type PersonRef,
} from '#/common/people';
import type { Viewer } from '#/common/viewer';
import { DatabaseService, type Db, type Tx } from '#/db/database.service';
import {
  activities,
  calendarEventDepartments,
  calendarEventMembers,
  calendarEvents,
  departmentMembers,
  departments,
  surveys,
  tasks,
  users,
} from '#/db/schema/index';
import { notify, type NotificationType } from '#/notifications/notify';
import { visibleEvents } from '../calendar.filters.ts';
import type {
  CalendarQuery,
  CreateEventDto,
  EventTime,
  UpdateEventDto,
} from '../dto/calendar.dto.ts';

/**
 * One entry on the calendar. Tasks, surveys and events share this shape; the
 * target only says what opens. All-day entries run to 00:00 after their last day.
 */
export interface CalendarItem {
  target: { type: 'task' | 'survey' | 'event'; id: number };
  /** Which date of a task or survey this is. */
  marks: '시작일' | '마감일' | null;
  title: string;
  startsAt: Date;
  endsAt: Date;
  allDay: boolean;
}

export interface EventDetail {
  id: number;
  title: string;
  description: string;
  location: string | null;
  startsAt: Date;
  endsAt: Date;
  allDay: boolean;
  activity: { id: number; title: string } | null;
  /** 참여자를 지정하지 않은 일정 */
  forEveryone: boolean;
  departments: DepartmentRef[];
  members: PersonRef[];
}

function instantsOf(time: EventTime) {
  return time.allDay
    ? {
        allDay: true,
        startsAt: startOfDay(time.start),
        endsAt: startOfNextDay(time.end),
      }
    : {
        allDay: false,
        startsAt: new Date(time.start),
        endsAt: new Date(time.end),
      };
}

@Injectable()
export class CalendarService {
  constructor(private readonly database: DatabaseService) {}

  private get db(): Db {
    return this.database.db;
  }

  /** CAL-R1 */
  async list(viewer: Viewer, query: CalendarQuery): Promise<CalendarItem[]> {
    const departmentId = query.department
      ? await departmentIdOf(this.db, viewer.id)
      : null;
    const from = startOfDay(query.from);
    const to = startOfNextDay(query.to);
    const [taskRows, surveyRows, eventRows] = await Promise.all([
      this.db
        .select({
          id: tasks.id,
          title: tasks.title,
          startAt: tasks.startAt,
          dueAt: tasks.dueAt,
        })
        .from(tasks)
        .where(
          and(
            or(
              and(gte(tasks.startAt, query.from), lte(tasks.startAt, query.to)),
              and(gte(tasks.dueAt, query.from), lte(tasks.dueAt, query.to)),
            ),
            query.council
              ? undefined
              : or(
                  eq(tasks.assigneeId, viewer.id),
                  departmentId === null
                    ? undefined
                    : eq(tasks.departmentId, departmentId),
                ),
          ),
        ),
      this.db
        .select({
          id: surveys.id,
          title: surveys.title,
          opensAt: surveys.opensAt,
          closesAt:
            sql<Date>`coalesce(${surveys.closedAt}, ${surveys.closesAt})`.mapWith(
              surveys.closesAt,
            ),
        })
        .from(surveys)
        .where(and(eq(surveys.stage, 'published'), isNotNull(surveys.opensAt))),
      this.db
        .select()
        .from(calendarEvents)
        .where(
          and(
            lt(calendarEvents.startsAt, to),
            or(
              gt(calendarEvents.endsAt, from),
              // An event that starts and ends at the same moment.
              gte(calendarEvents.startsAt, from),
            ),
            this.shownEvents(viewer, query.council, departmentId),
          ),
        ),
    ]);
    const items: CalendarItem[] = [];
    for (const { id, title, startAt, dueAt } of taskRows)
      for (const [marks, day] of [
        ['시작일', startAt],
        ['마감일', dueAt],
      ] as const)
        if (day >= query.from && day <= query.to)
          items.push({
            target: { type: 'task', id },
            marks,
            title,
            startsAt: startOfDay(day),
            endsAt: startOfNextDay(day),
            allDay: true,
          });
    for (const { id, title, opensAt, closesAt } of surveyRows)
      for (const [marks, at] of [
        ['시작일', opensAt],
        ['마감일', closesAt],
      ] as const)
        if (at && at >= from && at < to)
          items.push({
            target: { type: 'survey', id },
            marks,
            title,
            startsAt: at,
            endsAt: at,
            allDay: false,
          });
    for (const { id, title, startsAt, endsAt, allDay } of eventRows)
      items.push({
        target: { type: 'event', id },
        marks: null,
        title,
        startsAt,
        endsAt,
        allDay,
      });
    return items.sort(
      (a, b) =>
        a.startsAt.getTime() - b.startsAt.getTime() ||
        a.endsAt.getTime() - b.endsAt.getTime(),
    );
  }

  /** Every event a member may see is one of their own, so only the 서비스 관리자 has more to turn on. */
  private shownEvents(
    viewer: Viewer,
    council: boolean,
    departmentId: number | null,
  ): SQL | undefined {
    if (council) return visibleEvents(this.db, viewer);
    const own = visibleEvents(this.db, { ...viewer, permissions: 0 });
    if (departmentId === null) return own;
    return or(
      own,
      inArray(
        calendarEvents.id,
        this.db
          .select({ eventId: calendarEventDepartments.eventId })
          .from(calendarEventDepartments)
          .where(eq(calendarEventDepartments.departmentId, departmentId)),
      ),
    );
  }

  /** The viewer's own entries for today (HOM-08). */
  today(viewer: Viewer): Promise<CalendarItem[]> {
    const today = todayInSeoul();
    return this.list(viewer, {
      from: today,
      to: today,
      department: false,
      council: false,
    });
  }

  /** CAL-R2 */
  async get(viewer: Viewer, id: number): Promise<EventDetail> {
    const [row] = await this.db
      .select({
        event: calendarEvents,
        activity: { id: activities.id, title: activities.title },
      })
      .from(calendarEvents)
      .leftJoin(activities, eq(activities.id, calendarEvents.activityId))
      .where(and(eq(calendarEvents.id, id), visibleEvents(this.db, viewer)))
      .limit(1);
    if (!row) throw new NotFoundException('Event not found');
    const [eventDepartments, members] = await Promise.all([
      this.db
        .select({ id: departments.id, name: departments.name })
        .from(calendarEventDepartments)
        .innerJoin(
          departments,
          eq(departments.id, calendarEventDepartments.departmentId),
        )
        .where(eq(calendarEventDepartments.eventId, id))
        .orderBy(asc(departments.name)),
      this.db
        .select({ id: users.id, name: users.name })
        .from(calendarEventMembers)
        .innerJoin(users, eq(users.id, calendarEventMembers.userId))
        .where(eq(calendarEventMembers.eventId, id))
        .orderBy(asc(users.name)),
    ]);
    const { event, activity } = row;
    return {
      id: event.id,
      title: event.title,
      description: event.description,
      location: event.location,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      allDay: event.allDay,
      activity,
      forEveryone: event.forEveryone,
      departments: eventDepartments,
      members,
    };
  }

  private async setParticipants(
    tx: Tx,
    eventId: number,
    departmentIds: number[],
    memberIds: string[],
  ): Promise<void> {
    if (memberIds.length > 0) {
      const found = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(inArray(users.id, memberIds), councilMembers));
      if (found.length !== memberIds.length)
        throw new BadRequestException(
          'Only student council members can take part in an event',
        );
    }
    await tx
      .delete(calendarEventDepartments)
      .where(eq(calendarEventDepartments.eventId, eventId));
    await tx
      .delete(calendarEventMembers)
      .where(eq(calendarEventMembers.eventId, eventId));
    if (departmentIds.length > 0)
      await tx
        .insert(calendarEventDepartments)
        .values(
          departmentIds.map((departmentId) => ({ eventId, departmentId })),
        );
    if (memberIds.length > 0)
      await tx
        .insert(calendarEventMembers)
        .values(memberIds.map((userId) => ({ eventId, userId })));
  }

  private async participants(
    tx: Tx,
    event: { id: number; forEveryone: boolean },
  ) {
    const [eventDepartments, members] = await Promise.all([
      tx
        .select({ id: calendarEventDepartments.departmentId })
        .from(calendarEventDepartments)
        .where(eq(calendarEventDepartments.eventId, event.id)),
      tx
        .select({ id: calendarEventMembers.userId })
        .from(calendarEventMembers)
        .where(eq(calendarEventMembers.eventId, event.id)),
    ]);
    const departmentIds = eventDepartments.map((row) => row.id);
    const memberIds = members.map((row) => row.id);
    const people = await tx
      .select({ id: users.id })
      .from(users)
      .leftJoin(departmentMembers, eq(departmentMembers.userId, users.id))
      .where(
        and(
          councilMembers,
          event.forEveryone
            ? undefined
            : or(
                inArray(users.id, memberIds),
                inArray(departmentMembers.departmentId, departmentIds),
              ),
        ),
      );
    return { departmentIds, memberIds, userIds: people.map((row) => row.id) };
  }

  private send(
    tx: Tx,
    viewer: Viewer,
    type: NotificationType & `일정 ${string}`,
    event: { id: number; title: string },
    to: string[],
  ): Promise<void> {
    const verb = {
      '일정 추가': '추가',
      '일정 변경': '변경',
      '일정 취소': '취소',
    };
    return notify(tx, {
      type,
      to,
      actorId: viewer.id,
      summary: `‘${event.title}’ 일정이 ${verb[type]}되었어요.`,
      target:
        type === '일정 취소'
          ? { type: 'calendar' }
          : { type: 'event', id: event.id },
    });
  }

  private mapError(error: unknown): unknown {
    return mapPgError(
      error,
      PG_FOREIGN_KEY_VIOLATION,
      new BadRequestException('Linked activity or department not found'),
    );
  }

  /** CAL-C1 */
  async create(viewer: Viewer, dto: CreateEventDto): Promise<EventDetail> {
    const departmentIds = [...new Set(dto.departmentIds)];
    const memberIds = [...new Set(dto.memberIds)];
    const id = await this.db
      .transaction(async (tx) => {
        const [event] = await tx
          .insert(calendarEvents)
          .values({
            title: dto.title,
            description: dto.description ?? '',
            location: dto.location || null,
            ...instantsOf(dto.time),
            forEveryone: departmentIds.length + memberIds.length === 0,
            activityId: dto.activityId ?? null,
            createdById: viewer.id,
          })
          .returning();
        await this.setParticipants(tx, event.id, departmentIds, memberIds);
        const { userIds } = await this.participants(tx, event);
        await this.send(tx, viewer, '일정 추가', event, userIds);
        return event.id;
      })
      .catch((error: unknown) => {
        throw this.mapError(error);
      });
    return this.get(viewer, id);
  }

  private async lock(tx: Tx, id: number) {
    const [event] = await tx
      .select()
      .from(calendarEvents)
      .where(eq(calendarEvents.id, id))
      .for('update');
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  /** CAL-U1. People added to the event or taken off it hear of it as added or cancelled. */
  async update(
    viewer: Viewer,
    id: number,
    dto: UpdateEventDto,
  ): Promise<EventDetail> {
    await this.db
      .transaction(async (tx) => {
        const event = await this.lock(tx, id);
        const before = await this.participants(tx, event);
        let { forEveryone } = event;
        if (dto.departmentIds || dto.memberIds) {
          const departmentIds = [
            ...new Set(dto.departmentIds ?? before.departmentIds),
          ];
          const memberIds = [...new Set(dto.memberIds ?? before.memberIds)];
          forEveryone = departmentIds.length + memberIds.length === 0;
          await this.setParticipants(tx, id, departmentIds, memberIds);
        }
        const values = {
          title: dto.title ?? event.title,
          description: dto.description ?? event.description,
          location:
            dto.location === undefined ? event.location : dto.location || null,
          startsAt: event.startsAt,
          endsAt: event.endsAt,
          allDay: event.allDay,
          ...(dto.time && instantsOf(dto.time)),
          activityId:
            dto.activityId === undefined ? event.activityId : dto.activityId,
        };
        await tx
          .update(calendarEvents)
          .set({ ...values, forEveryone })
          .where(eq(calendarEvents.id, id));
        const changed = (Object.keys(values) as (keyof typeof values)[]).some(
          (key) => String(values[key]) !== String(event[key]),
        );
        const after = await this.participants(tx, { id, forEveryone });
        const was = new Set(before.userIds);
        const is = new Set(after.userIds);
        const ref = { id, title: values.title };
        await this.send(
          tx,
          viewer,
          '일정 추가',
          ref,
          after.userIds.filter((userId) => !was.has(userId)),
        );
        await this.send(
          tx,
          viewer,
          '일정 취소',
          { id, title: event.title },
          before.userIds.filter((userId) => !is.has(userId)),
        );
        if (changed)
          await this.send(
            tx,
            viewer,
            '일정 변경',
            ref,
            after.userIds.filter((userId) => was.has(userId)),
          );
      })
      .catch((error: unknown) => {
        throw this.mapError(error);
      });
    return this.get(viewer, id);
  }

  /** CAL-D1 */
  async remove(viewer: Viewer, id: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      const event = await this.lock(tx, id);
      const { userIds } = await this.participants(tx, event);
      await tx.delete(calendarEvents).where(eq(calendarEvents.id, id));
      await this.send(tx, viewer, '일정 취소', event, userIds);
    });
  }
}
