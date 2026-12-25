import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { createdAt, oneOf, updatedAt } from './columns.ts';
import { activities, departments, tasks, users } from './schema.ts';
import {
  notificationFeatures,
  notificationTargets,
  type MemberSnapshot,
} from './values.ts';

/** 학생회 권한과 부서의 변경 이력 (ORG-R3) */
export const memberChanges = pgTable(
  'member_changes',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    actorId: uuid('actor_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    before: jsonb('before').$type<MemberSnapshot>().notNull(),
    after: jsonb('after').$type<MemberSnapshot>().notNull(),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('member_changes_user_idx').on(table.userId)],
);

/**
 * An uploaded file. The bytes are in UPLOAD_DIR under storageKey. Files that no
 * task or message uses are removed after a day (see files.service.ts).
 */
export const files = pgTable('files', {
  id: uuid('id').primaryKey().defaultRandom(),
  ownerId: uuid('owner_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  name: text('name').notNull(),
  mimeType: text('mime_type').notNull(),
  size: integer('size').notNull(),
  storageKey: text('storage_key').notNull().unique(),
  createdAt: createdAt(),
});

/** 업무의 첨부 자료. 업무 참여자만 볼 수 있다 (기능 명세서 5.4). */
export const taskFiles = pgTable(
  'task_files',
  {
    taskId: integer('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    fileId: uuid('file_id')
      .notNull()
      .references(() => files.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.taskId, table.fileId] }),
    index('task_files_file_idx').on(table.fileId),
  ],
);

/**
 * 채팅방 (기능 명세서 5.8). A 부서 채팅방 has departmentId and a 업무 채팅방 has
 * taskId; both take their name from there. Without a name the room shows the
 * other participants' names.
 */
export const chatRooms = pgTable(
  'chat_rooms',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    name: text('name'),
    departmentId: integer('department_id')
      .unique()
      .references(() => departments.id, { onDelete: 'cascade' }),
    taskId: integer('task_id')
      .unique()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (table) => [
    check(
      'chat_rooms_one_source',
      sql`num_nonnulls(${table.name}, ${table.departmentId}, ${table.taskId}) <= 1`,
    ),
  ],
);

/** 채팅방 참여자. lastReadMessageId starts at the newest message, so earlier ones never count as unread. */
export const chatMembers = pgTable(
  'chat_members',
  {
    roomId: integer('room_id')
      .notNull()
      .references(() => chatRooms.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    lastReadMessageId: integer('last_read_message_id').notNull().default(0),
    /** 채팅방 고정 (CHT-U5) */
    pinnedAt: timestamp('pinned_at', { withTimezone: true }),
    joinedAt: timestamp('joined_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.roomId, table.userId] }),
    index('chat_members_user_idx').on(table.userId),
  ],
);

/** 채팅 메시지. A deleted message stays as an empty row so its replies keep their place. */
export const chatMessages = pgTable(
  'chat_messages',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    roomId: integer('room_id')
      .notNull()
      .references(() => chatRooms.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    text: text('text').notNull(),
    replyToId: integer('reply_to_id').references(
      (): AnyPgColumn => chatMessages.id,
      { onDelete: 'set null' },
    ),
    /** 전달한 메시지 (CHT-C6) */
    forwarded: boolean('forwarded').notNull().default(false),
    /** 메시지 고정 (CHT-C7) */
    pinnedAt: timestamp('pinned_at', { withTimezone: true }),
    editedAt: timestamp('edited_at', { withTimezone: true }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (table) => [index('chat_messages_room_idx').on(table.roomId, table.id)],
);

export const chatMentions = pgTable(
  'chat_mentions',
  {
    messageId: integer('message_id')
      .notNull()
      .references(() => chatMessages.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.messageId, table.userId] }),
    index('chat_mentions_user_idx').on(table.userId),
  ],
);

export const chatReactions = pgTable(
  'chat_reactions',
  {
    messageId: integer('message_id')
      .notNull()
      .references(() => chatMessages.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    emoji: text('emoji').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.messageId, table.userId, table.emoji] }),
  ],
);

/** A forwarded message shares the file with the original. */
export const chatMessageFiles = pgTable(
  'chat_message_files',
  {
    messageId: integer('message_id')
      .notNull()
      .references(() => chatMessages.id, { onDelete: 'cascade' }),
    fileId: uuid('file_id')
      .notNull()
      .references(() => files.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.messageId, table.fileId] }),
    index('chat_message_files_file_idx').on(table.fileId),
  ],
);

/**
 * 직접 추가한 일정 (CAL-C1). An all-day event starts at 00:00 on its first day
 * and ends at 00:00 after its last day, in Seoul.
 */
export const calendarEvents = pgTable(
  'calendar_events',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    location: text('location'),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    allDay: boolean('all_day').notNull().default(false),
    /** 참여자를 지정하지 않은 일정. Kept as a column so deleting the only 참여 부서 does not open the event to everyone. */
    forEveryone: boolean('for_everyone').notNull(),
    activityId: integer('activity_id').references(() => activities.id, {
      onDelete: 'set null',
    }),
    createdById: uuid('created_by_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    check(
      'calendar_events_ends_after_start',
      sql`${table.endsAt} >= ${table.startsAt}`,
    ),
    index('calendar_events_starts_at_idx').on(table.startsAt),
  ],
);

export const calendarEventDepartments = pgTable(
  'calendar_event_departments',
  {
    eventId: integer('event_id')
      .notNull()
      .references(() => calendarEvents.id, { onDelete: 'cascade' }),
    departmentId: integer('department_id')
      .notNull()
      .references(() => departments.id, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.departmentId] })],
);

export const calendarEventMembers = pgTable(
  'calendar_event_members',
  {
    eventId: integer('event_id')
      .notNull()
      .references(() => calendarEvents.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.userId] })],
);

/** 알림 (기능 명세서 5.10). Written by notify() in notifications/notify.ts. */
export const notifications = pgTable(
  'notifications',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    feature: text('feature', { enum: notificationFeatures }).notNull(),
    type: text('type').notNull(),
    summary: text('summary').notNull(),
    targetType: text('target_type', { enum: notificationTargets }).notNull(),
    targetId: text('target_id'),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (table) => [
    check('notifications_feature', oneOf(table.feature, notificationFeatures)),
    check(
      'notifications_target_type',
      oneOf(table.targetType, notificationTargets),
    ),
    index('notifications_user_idx').on(table.userId, table.id),
  ],
);

/** Features a user turned off (NTF-U1). No row means on. */
export const notificationOptOuts = pgTable(
  'notification_opt_outs',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    feature: text('feature', { enum: notificationFeatures }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.feature] })],
);

/** 활동 기록 (기능 명세서 5.7), copied from the manifest deployed with the PDFs. */
export const activityRecords = pgTable('activity_records', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  publishedAt: timestamp('published_at', { withTimezone: true }).notNull(),
  file: text('file').notNull(),
});
