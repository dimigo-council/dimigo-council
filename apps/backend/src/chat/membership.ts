import { and, eq, inArray, isNotNull, ne, sql } from 'drizzle-orm';
import type { Tx } from '#/db/database.service';
import { chatMembers, chatMessages, chatRooms } from '#/db/schema/index';

/**
 * Adds participants. Their read position starts at the newest message, so what
 * was said before they joined is readable but never unread.
 */
export async function joinRoom(
  tx: Tx,
  roomId: number,
  userIds: string[],
): Promise<void> {
  if (userIds.length === 0) return;
  const [{ newest }] = await tx
    .select({ newest: sql<number>`coalesce(max(${chatMessages.id}), 0)` })
    .from(chatMessages)
    .where(eq(chatMessages.roomId, roomId));
  await tx
    .insert(chatMembers)
    .values(
      userIds.map((userId) => ({ roomId, userId, lastReadMessageId: newest })),
    )
    .onConflictDoNothing();
}

/** Keeps a user in the 부서 채팅방 of their department only. */
export async function syncDepartmentRoom(
  tx: Tx,
  userId: string,
  departmentId: number | null,
): Promise<void> {
  await tx.delete(chatMembers).where(
    and(
      eq(chatMembers.userId, userId),
      inArray(
        chatMembers.roomId,
        tx
          .select({ id: chatRooms.id })
          .from(chatRooms)
          .where(
            and(
              isNotNull(chatRooms.departmentId),
              departmentId === null
                ? undefined
                : ne(chatRooms.departmentId, departmentId),
            ),
          ),
      ),
    ),
  );
  if (departmentId === null) return;
  const [room] = await tx
    .select({ id: chatRooms.id })
    .from(chatRooms)
    .where(eq(chatRooms.departmentId, departmentId));
  if (room) await joinRoom(tx, room.id, [userId]);
}

/** 학생회를 떠난 구성원 leaves every room; their messages stay. */
export async function leaveAllRooms(tx: Tx, userId: string): Promise<void> {
  await tx.delete(chatMembers).where(eq(chatMembers.userId, userId));
}
