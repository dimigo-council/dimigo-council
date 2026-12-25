import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { councilMembers, type PersonRef } from '#/common/people';
import type { Viewer } from '#/common/viewer';
import { DatabaseService, type Db, type Tx } from '#/db/database.service';
import {
  chatMembers,
  chatMentions,
  chatMessages,
  chatRooms,
  departmentMembers,
  departments,
  tasks,
  users,
} from '#/db/schema/index';
import { RealtimeService } from '#/realtime/providers/realtime.service';
import { findRoom, memberIdsOf, openRoom } from '../chat.access.ts';
import { roomTitle } from '../chat.policy.ts';
import type { CreateRoomDto } from '../dto/chat.dto.ts';
import { joinRoom } from '../membership.ts';
import { messageViews, type MessageView } from './message-views.ts';

export interface RoomView {
  id: number;
  title: string;
  /** Set for the 부서 채팅방. */
  department: { id: number; name: string } | null;
  /** Set for the 업무 채팅방. */
  task: { id: number; title: string } | null;
  joined: boolean;
  memberCount: number;
}

export interface RoomSummary extends RoomView {
  pinned: boolean;
  lastMessage: Pick<
    MessageView,
    'id' | 'author' | 'text' | 'deleted' | 'attachments' | 'sentAt'
  > | null;
  unreadCount: number;
  unreadMention: boolean;
}

export interface RoomMember extends PersonRef {
  pictureUrl: string | null;
  department: string | null;
  position: string | null;
}

const roomColumns = {
  id: chatRooms.id,
  name: chatRooms.name,
  departmentId: departments.id,
  departmentName: departments.name,
  taskId: tasks.id,
  taskTitle: tasks.title,
};

@Injectable()
export class ChatRoomsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly realtime: RealtimeService,
  ) {}

  private get db(): Db {
    return this.database.db;
  }

  /** CHT-R1: pinned rooms first, then the latest activity. */
  async list(viewer: Viewer): Promise<RoomSummary[]> {
    const unread = sql`${chatMessages.roomId} = ${chatRooms.id}
      AND ${chatMessages.id} > ${chatMembers.lastReadMessageId}
      AND ${chatMessages.deletedAt} IS NULL
      AND ${chatMessages.authorId} IS DISTINCT FROM ${viewer.id}`;
    const rows = await this.db
      .select({
        ...roomColumns,
        pinnedAt: chatMembers.pinnedAt,
        createdAt: chatRooms.createdAt,
        lastMessageId: sql<
          number | null
        >`(SELECT max(${chatMessages.id}) FROM ${chatMessages} WHERE ${chatMessages.roomId} = ${chatRooms.id})`,
        unreadCount: sql<number>`(SELECT count(*)::int FROM ${chatMessages} WHERE ${unread})`,
        unreadMention: sql<boolean>`EXISTS (
          SELECT 1 FROM ${chatMessages}
          INNER JOIN ${chatMentions} ON ${chatMentions.messageId} = ${chatMessages.id}
          WHERE ${unread} AND ${chatMentions.userId} = ${viewer.id}
        )`,
      })
      .from(chatMembers)
      .innerJoin(chatRooms, eq(chatRooms.id, chatMembers.roomId))
      .leftJoin(departments, eq(departments.id, chatRooms.departmentId))
      .leftJoin(tasks, eq(tasks.id, chatRooms.taskId))
      .where(eq(chatMembers.userId, viewer.id));
    const lastIds = rows.flatMap((row) =>
      row.lastMessageId ? [row.lastMessageId] : [],
    );
    const lastRows = lastIds.length
      ? await this.db
          .select()
          .from(chatMessages)
          .where(inArray(chatMessages.id, lastIds))
      : [];
    const [views, last] = await Promise.all([
      this.views(viewer, rows, true),
      messageViews(this.db, viewer, lastRows),
    ]);
    const lastByRoom = new Map(last.map((view) => [view.roomId, view]));
    return rows
      .map((row, index) => {
        const message = lastByRoom.get(row.id);
        return {
          activeAt: message?.sentAt ?? row.createdAt,
          room: {
            ...views[index],
            pinned: row.pinnedAt !== null,
            lastMessage: message
              ? {
                  id: message.id,
                  author: message.author,
                  text: message.text,
                  deleted: message.deleted,
                  attachments: message.attachments,
                  sentAt: message.sentAt,
                }
              : null,
            unreadCount: row.unreadCount,
            unreadMention: row.unreadMention,
          },
        };
      })
      .sort(
        (a, b) =>
          Number(b.room.pinned) - Number(a.room.pinned) ||
          b.activeAt.getTime() - a.activeAt.getTime(),
      )
      .map(({ room }) => room);
  }

  private async views(
    viewer: Viewer,
    rows: {
      id: number;
      name: string | null;
      departmentId: number | null;
      departmentName: string | null;
      taskId: number | null;
      taskTitle: string | null;
    }[],
    joined: boolean,
  ): Promise<RoomView[]> {
    if (rows.length === 0) return [];
    const members = await this.db
      .select({
        roomId: chatMembers.roomId,
        id: users.id,
        name: users.name,
      })
      .from(chatMembers)
      .innerJoin(users, eq(users.id, chatMembers.userId))
      .where(
        inArray(
          chatMembers.roomId,
          rows.map((row) => row.id),
        ),
      )
      .orderBy(asc(chatMembers.joinedAt), asc(users.name));
    return rows.map((row) => {
      const inRoom = members.filter((member) => member.roomId === row.id);
      return {
        id: row.id,
        title: roomTitle(
          row.name ?? row.departmentName ?? row.taskTitle,
          inRoom
            .filter((member) => member.id !== viewer.id)
            .map((member) => member.name),
        ),
        department:
          row.departmentId !== null && row.departmentName !== null
            ? { id: row.departmentId, name: row.departmentName }
            : null,
        task:
          row.taskId !== null && row.taskTitle !== null
            ? { id: row.taskId, title: row.taskTitle }
            : null,
        joined,
        memberCount: inRoom.length,
      };
    });
  }

  /** A room's header. For a 업무 채팅방 not joined yet, all that is shown besides the task. */
  async get(viewer: Viewer, roomId: number): Promise<RoomView> {
    const { joined } = await findRoom(this.db, viewer, roomId);
    const rows = await this.db
      .select(roomColumns)
      .from(chatRooms)
      .leftJoin(departments, eq(departments.id, chatRooms.departmentId))
      .leftJoin(tasks, eq(tasks.id, chatRooms.taskId))
      .where(eq(chatRooms.id, roomId));
    const [view] = await this.views(viewer, rows, joined);
    if (!view) throw new NotFoundException('Chat room not found');
    return view;
  }

  private async checkCouncil(tx: Tx, userIds: string[]): Promise<void> {
    if (userIds.length === 0)
      throw new BadRequestException('Choose at least one council member');
    const found = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(inArray(users.id, userIds), councilMembers));
    if (found.length !== userIds.length)
      throw new BadRequestException(
        'Only student council members can join a chat room',
      );
  }

  private async changed(roomId: number, also: string[] = []): Promise<void> {
    const audience = [...(await memberIdsOf(this.db, roomId)), ...also];
    this.realtime.publish(audience, { type: 'chat.room', roomId });
  }

  /** CHT-C1 */
  async create(viewer: Viewer, dto: CreateRoomDto): Promise<RoomView> {
    const others = dto.memberIds.filter((id) => id !== viewer.id);
    if (others.length > 1 && !dto.name)
      throw new BadRequestException('Give the chat room a name');
    const roomId = await this.db.transaction(async (tx) => {
      await this.checkCouncil(tx, others);
      const [room] = await tx
        .insert(chatRooms)
        .values({ name: dto.name ?? null })
        .returning({ id: chatRooms.id });
      await joinRoom(tx, room.id, [viewer.id, ...others]);
      return room.id;
    });
    await this.changed(roomId);
    return this.get(viewer, roomId);
  }

  /** CHT-U1. 부서 and 업무 rooms take their name from the department and the task. */
  async rename(
    viewer: Viewer,
    roomId: number,
    name: string,
  ): Promise<RoomView> {
    const room = await openRoom(this.db, viewer, roomId);
    if (room.departmentId !== null || room.taskId !== null)
      throw new ForbiddenException(
        'Department and task chat rooms cannot be renamed',
      );
    await this.db
      .update(chatRooms)
      .set({ name })
      .where(eq(chatRooms.id, roomId));
    await this.changed(roomId);
    return this.get(viewer, roomId);
  }

  /** CHT-U1. Everyone in the department is already in its room, so it takes no invitations. */
  async invite(
    viewer: Viewer,
    roomId: number,
    userIds: string[],
  ): Promise<RoomView> {
    const room = await openRoom(this.db, viewer, roomId);
    if (room.departmentId !== null)
      throw new ForbiddenException(
        'Only department members can be in a department chat room',
      );
    await this.db.transaction(async (tx) => {
      await this.checkCouncil(tx, userIds);
      await joinRoom(tx, roomId, userIds);
    });
    await this.changed(roomId);
    return this.get(viewer, roomId);
  }

  /** CHT-U3 */
  async join(viewer: Viewer, roomId: number): Promise<RoomView> {
    const room = await findRoom(this.db, viewer, roomId);
    if (room.taskId === null)
      throw new ForbiddenException('Only task chat rooms can be joined freely');
    await this.db.transaction((tx) => joinRoom(tx, roomId, [viewer.id]));
    await this.changed(roomId);
    return this.get(viewer, roomId);
  }

  /** CHT-U4 */
  async leave(viewer: Viewer, roomId: number): Promise<void> {
    const room = await findRoom(this.db, viewer, roomId);
    if (room.departmentId !== null)
      throw new ConflictException(
        'You cannot leave the chat room of your department',
      );
    await this.db
      .delete(chatMembers)
      .where(
        and(eq(chatMembers.roomId, roomId), eq(chatMembers.userId, viewer.id)),
      );
    await this.changed(roomId, [viewer.id]);
  }

  /** CHT-U5 */
  async setPinned(
    viewer: Viewer,
    roomId: number,
    pinned: boolean,
  ): Promise<void> {
    const updated = await this.db
      .update(chatMembers)
      .set({ pinnedAt: pinned ? new Date() : null })
      .where(
        and(eq(chatMembers.roomId, roomId), eq(chatMembers.userId, viewer.id)),
      )
      .returning({ roomId: chatMembers.roomId });
    if (updated.length === 0)
      throw new NotFoundException('Chat room not found');
  }

  /** CHT-R6 */
  async listMembers(viewer: Viewer, roomId: number): Promise<RoomMember[]> {
    await openRoom(this.db, viewer, roomId);
    return this.db
      .select({
        id: users.id,
        name: users.name,
        pictureUrl: users.pictureUrl,
        department: departments.name,
        position: departmentMembers.position,
      })
      .from(chatMembers)
      .innerJoin(users, eq(users.id, chatMembers.userId))
      .leftJoin(departmentMembers, eq(departmentMembers.userId, users.id))
      .leftJoin(departments, eq(departments.id, departmentMembers.departmentId))
      .where(eq(chatMembers.roomId, roomId))
      .orderBy(asc(users.name), asc(users.id));
  }
}
