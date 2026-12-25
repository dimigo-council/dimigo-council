import { Injectable } from '@nestjs/common';
import { and, eq, sql, type SQL } from 'drizzle-orm';
import { visibleActivities } from '#/activities/activities.filters';
import { visibleEvents } from '#/calendar/calendar.filters';
import { startOfDay, startOfNextDay } from '#/common/dates';
import { offsetOf, pageOf, type Page } from '#/common/pagination';
import { containsText } from '#/common/search';
import { inMode, isCouncil, type Viewer } from '#/common/viewer';
import { DatabaseService, type Db } from '#/db/database.service';
import {
  activities,
  activityHistories,
  activityRecords,
  calendarEventDepartments,
  calendarEvents,
  chatMembers,
  chatMessageFiles,
  chatMessages,
  chatRooms,
  files,
  inquiries,
  surveys,
  taskLogs,
  tasks,
} from '#/db/schema/index';
import { visibleInquiries } from '#/inquiries/inquiries.filters';
import { visibleSurveys } from '#/surveys/surveys.filters';
import type { SearchQuery, SearchType } from '../dto/search.dto.ts';
import { snippetOf } from '../snippet.ts';

export interface SearchResult {
  type: SearchType;
  id: number | string;
  /** Null for a 채팅 메시지, which has no title. */
  title: string | null;
  /** The part of the text around the word. Null when only the title has it. */
  snippet: string | null;
  at: Date;
  /** The 채팅방 of a 채팅 메시지. */
  roomId: number | null;
}

export interface SearchPage extends Page<SearchResult> {
  /** Types the viewer can find in the current mode, for the filter. */
  types: SearchType[];
}

interface FoundRow extends Record<string, unknown> {
  type: SearchType;
  id: string;
  title: string | null;
  texts: string[];
  /** Seconds since 1970. */
  at: number;
  room_id: number | null;
}

@Injectable()
export class SearchService {
  constructor(private readonly database: DatabaseService) {}

  private get db(): Db {
    return this.database.db;
  }

  /** SCH-R1, SCH-R2 */
  async search(user: Viewer, query: SearchQuery): Promise<SearchPage> {
    const viewer = inMode(user, query.mode);
    const sources = this.sources(viewer);
    const types = Object.keys(sources) as SearchType[];
    const chosen = query.type
      ? types.filter((type) => type === query.type)
      : types;
    if (chosen.length === 0) return { ...pageOf([], 0, query), types };
    const found = sql`FROM (${sql.join(
      chosen.map((type) => sources[type]!),
      sql` UNION ALL `,
    )}) AS item
      WHERE (${containsText(sql`item.title`, query.q)}
        OR EXISTS (
          SELECT 1 FROM unnest(item.texts) AS part(text)
          WHERE ${containsText(sql`part.text`, query.q)}
        ))
        ${query.departmentId ? sql`AND ${query.departmentId}::int = ANY(item.departments)` : sql``}
        ${query.from ? sql`AND item.at >= ${startOfDay(query.from).toISOString()}::timestamptz` : sql``}
        ${query.to ? sql`AND item.at < ${startOfNextDay(query.to).toISOString()}::timestamptz` : sql``}`;
    const [{ rows }, { rows: totals }] = await Promise.all([
      this.db.execute<FoundRow>(sql`
        SELECT item.type, item.id, item.title, item.texts, item.room_id,
          extract(epoch FROM item.at)::float8 AS at
        ${found}
        ORDER BY item.at DESC, item.type, item.id DESC
        LIMIT ${query.pageSize} OFFSET ${offsetOf(query)}`),
      this.db.execute<{ total: number }>(
        sql`SELECT count(*)::int AS total ${found}`,
      ),
    ]);
    const items = rows.map((row) => ({
      type: row.type,
      id: row.type === '활동 기록' ? row.id : Number(row.id),
      title: row.title,
      snippet: snippetOf(row.texts, query.q),
      at: new Date(row.at * 1000),
      roomId: row.room_id,
    }));
    return { ...pageOf(items, totals[0].total, query), types };
  }

  /**
   * One SELECT for each type the viewer can find, with the same access rules as
   * the screens. Columns: type, id, title, texts, departments, at, room_id.
   */
  private sources(viewer: Viewer): Partial<Record<SearchType, SQL>> {
    const where = (condition: SQL | undefined) =>
      condition ? sql`WHERE ${condition}` : sql``;
    const forVisitors = {
      활동: sql`SELECT '활동' AS type, ${activities.id}::text AS id, ${activities.title} AS title,
          ARRAY[${activities.description}] || ARRAY(
            SELECT concat_ws(' ', ${activityHistories.title}, ${activityHistories.body})
            FROM ${activityHistories}
            WHERE ${activityHistories.activityId} = ${activities.id}
            ORDER BY ${activityHistories.at} DESC
          ) AS texts,
          ARRAY[${activities.departmentId}] AS departments, ${activities.createdAt} AS at, NULL::int AS room_id
        FROM ${activities} ${where(visibleActivities(viewer))}`,
      설문: sql`SELECT '설문' AS type, ${surveys.id}::text AS id, ${surveys.title} AS title,
          ARRAY[${surveys.intro}] AS texts,
          ARRAY[${surveys.departmentId}] AS departments, ${surveys.opensAt} AS at, NULL::int AS room_id
        FROM ${surveys} ${where(and(eq(surveys.stage, 'published'), visibleSurveys(viewer)))}`,
      질의: sql`SELECT '질의' AS type, ${inquiries.id}::text AS id, ${inquiries.title} AS title,
          ARRAY[${inquiries.body}, coalesce(${inquiries.answerBody}, '')] AS texts,
          ARRAY[${inquiries.departmentId}] AS departments, ${inquiries.createdAt} AS at, NULL::int AS room_id
        FROM ${inquiries} ${where(visibleInquiries(viewer))}`,
      '활동 기록': sql`SELECT '활동 기록' AS type, ${activityRecords.id} AS id, ${activityRecords.title} AS title,
          ARRAY[]::text[] AS texts,
          ARRAY[]::int[] AS departments, ${activityRecords.publishedAt} AS at, NULL::int AS room_id
        FROM ${activityRecords}`,
    };
    if (!isCouncil(viewer)) return forVisitors;
    return {
      ...forVisitors,
      업무: sql`SELECT '업무' AS type, ${tasks.id}::text AS id, ${tasks.title} AS title,
          ARRAY[${tasks.description}] || ARRAY(
            SELECT ${taskLogs.text} FROM ${taskLogs}
            WHERE ${taskLogs.taskId} = ${tasks.id}
            ORDER BY ${taskLogs.at} DESC
          ) AS texts,
          ARRAY[${tasks.departmentId}] AS departments, ${tasks.createdAt} AS at, NULL::int AS room_id
        FROM ${tasks}`,
      '채팅 메시지': sql`SELECT '채팅 메시지' AS type, ${chatMessages.id}::text AS id, NULL AS title,
          ARRAY[${chatMessages.text}] || ARRAY(
            SELECT ${files.name} FROM ${chatMessageFiles}
            INNER JOIN ${files} ON ${files.id} = ${chatMessageFiles.fileId}
            WHERE ${chatMessageFiles.messageId} = ${chatMessages.id}
            ORDER BY ${chatMessageFiles.position}
          ) AS texts,
          ARRAY[${chatRooms.departmentId}] AS departments, ${chatMessages.createdAt} AS at, ${chatMessages.roomId} AS room_id
        FROM ${chatMessages}
        INNER JOIN ${chatRooms} ON ${chatRooms.id} = ${chatMessages.roomId}
        INNER JOIN ${chatMembers} ON ${chatMembers.roomId} = ${chatMessages.roomId}
          AND ${chatMembers.userId} = ${viewer.id}
        WHERE ${chatMessages.deletedAt} IS NULL`,
      일정: sql`SELECT '일정' AS type, ${calendarEvents.id}::text AS id, ${calendarEvents.title} AS title,
          ARRAY[${calendarEvents.description}] AS texts,
          ARRAY(
            SELECT ${calendarEventDepartments.departmentId} FROM ${calendarEventDepartments}
            WHERE ${calendarEventDepartments.eventId} = ${calendarEvents.id}
          ) AS departments, ${calendarEvents.startsAt} AS at, NULL::int AS room_id
        FROM ${calendarEvents} ${where(visibleEvents(this.db, viewer))}`,
    };
  }
}
