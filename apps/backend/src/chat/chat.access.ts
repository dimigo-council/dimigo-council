import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { isAdmin, type Viewer } from '#/common/viewer';
import type { Db } from '#/db/database.service';
import { chatMembers, chatRooms } from '#/db/schema/index';

type Reader = Pick<Db, 'select'>;

export interface RoomAccess {
  id: number;
  name: string | null;
  departmentId: number | null;
  taskId: number | null;
  joined: boolean;
  lastReadMessageId: number;
}

/** A room the viewer may know about: one they joined, or any 업무 채팅방. */
export async function findRoom(
  db: Reader,
  viewer: Viewer,
  roomId: number,
): Promise<RoomAccess> {
  const [row] = await db
    .select({
      id: chatRooms.id,
      name: chatRooms.name,
      departmentId: chatRooms.departmentId,
      taskId: chatRooms.taskId,
      memberId: chatMembers.userId,
      lastReadMessageId: chatMembers.lastReadMessageId,
    })
    .from(chatRooms)
    .leftJoin(
      chatMembers,
      and(
        eq(chatMembers.roomId, chatRooms.id),
        eq(chatMembers.userId, viewer.id),
      ),
    )
    .where(eq(chatRooms.id, roomId))
    .limit(1);
  const joined = row?.memberId != null;
  if (!row || (!joined && row.taskId === null && !isAdmin(viewer)))
    throw new NotFoundException('Chat room not found');
  const { memberId: _memberId, lastReadMessageId, ...room } = row;
  return { ...room, joined, lastReadMessageId: lastReadMessageId ?? 0 };
}

/** A room whose messages the viewer may read: 참여자 and the 서비스 관리자. */
export async function openRoom(
  db: Reader,
  viewer: Viewer,
  roomId: number,
): Promise<RoomAccess> {
  const room = await findRoom(db, viewer, roomId);
  if (!room.joined && !isAdmin(viewer))
    throw new ForbiddenException('Join the chat room first');
  return room;
}

export async function memberIdsOf(
  db: Reader,
  roomId: number,
): Promise<string[]> {
  const rows = await db
    .select({ userId: chatMembers.userId })
    .from(chatMembers)
    .where(eq(chatMembers.roomId, roomId));
  return rows.map((row) => row.userId);
}
