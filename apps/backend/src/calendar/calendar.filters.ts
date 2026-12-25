import { and, eq, exists, or, type SQL } from 'drizzle-orm';
import { isAdmin, type Viewer } from '#/common/viewer';
import type { Db } from '#/db/database.service';
import {
  calendarEventDepartments,
  calendarEventMembers,
  calendarEvents,
  departmentMembers,
} from '#/db/schema/index';

type Reader = Pick<Db, 'select'>;

/** Events the user takes part in, themselves or with their department, and events for everyone. */
export function eventsOf(db: Reader, userId: string): SQL {
  return or(
    eq(calendarEvents.forEveryone, true),
    exists(
      db
        .select({ userId: calendarEventMembers.userId })
        .from(calendarEventMembers)
        .where(
          and(
            eq(calendarEventMembers.eventId, calendarEvents.id),
            eq(calendarEventMembers.userId, userId),
          ),
        ),
    ),
    exists(
      db
        .select({ userId: departmentMembers.userId })
        .from(calendarEventDepartments)
        .innerJoin(
          departmentMembers,
          eq(
            departmentMembers.departmentId,
            calendarEventDepartments.departmentId,
          ),
        )
        .where(
          and(
            eq(calendarEventDepartments.eventId, calendarEvents.id),
            eq(departmentMembers.userId, userId),
          ),
        ),
    ),
  )!;
}

/** Events a council member may open. The 서비스 관리자 sees every event. */
export function visibleEvents(db: Reader, viewer: Viewer): SQL | undefined {
  return isAdmin(viewer) ? undefined : eventsOf(db, viewer.id);
}
