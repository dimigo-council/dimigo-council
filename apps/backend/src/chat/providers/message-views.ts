import { and, asc, eq, inArray } from 'drizzle-orm';
import { loadPeople, refOf, type PersonRef } from '#/common/people';
import type { Viewer } from '#/common/viewer';
import type { Db } from '#/db/database.service';
import {
  chatMembers,
  chatMentions,
  chatMessageFiles,
  chatMessages,
  chatReactions,
  files,
  users,
} from '#/db/schema/index';
import { attachedFileColumns, type AttachedFile } from '#/files/attachments';
import { DELETED_TEXT } from '../chat.policy.ts';

export type MessageRow = typeof chatMessages.$inferSelect;

export interface MessageView {
  id: number;
  roomId: number;
  author: PersonRef | null;
  text: string;
  deleted: boolean;
  /** 수정됨 */
  edited: boolean;
  forwarded: boolean;
  pinned: boolean;
  sentAt: Date;
  replyTo: {
    id: number;
    author: PersonRef | null;
    text: string;
    deleted: boolean;
  } | null;
  mentions: PersonRef[];
  attachments: AttachedFile[];
  reactions: { emoji: string; mine: boolean; people: PersonRef[] }[];
  /** 아직 읽지 않은 참여자 수 */
  unreadMembers: number;
}

function groupBy<T, K>(rows: T[], key: (row: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const row of rows) {
    const group = groups.get(key(row));
    if (group) group.push(row);
    else groups.set(key(row), [row]);
  }
  return groups;
}

/** Fills in everything shown with each message. Rows must be in rooms the viewer may read. */
export async function messageViews(
  db: Db,
  viewer: Viewer,
  rows: MessageRow[],
): Promise<MessageView[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);
  const roomIds = [...new Set(rows.map((row) => row.roomId))];
  const replyIds = [
    ...new Set(rows.flatMap((row) => (row.replyToId ? [row.replyToId] : []))),
  ];
  const [originals, mentions, attachments, reactions, members] =
    await Promise.all([
      replyIds.length
        ? db
            .select()
            .from(chatMessages)
            .where(inArray(chatMessages.id, replyIds))
        : Promise.resolve([]),
      db
        .select({
          messageId: chatMentions.messageId,
          id: users.id,
          name: users.name,
        })
        .from(chatMentions)
        .innerJoin(users, eq(users.id, chatMentions.userId))
        .where(inArray(chatMentions.messageId, ids)),
      db
        .select({
          messageId: chatMessageFiles.messageId,
          ...attachedFileColumns,
        })
        .from(chatMessageFiles)
        .innerJoin(files, eq(files.id, chatMessageFiles.fileId))
        .where(inArray(chatMessageFiles.messageId, ids))
        .orderBy(asc(chatMessageFiles.position)),
      db
        .select({
          messageId: chatReactions.messageId,
          emoji: chatReactions.emoji,
          id: users.id,
          name: users.name,
        })
        .from(chatReactions)
        .innerJoin(users, eq(users.id, chatReactions.userId))
        .where(inArray(chatReactions.messageId, ids))
        .orderBy(asc(chatReactions.createdAt)),
      db
        .select({
          roomId: chatMembers.roomId,
          userId: chatMembers.userId,
          lastRead: chatMembers.lastReadMessageId,
        })
        .from(chatMembers)
        .where(and(inArray(chatMembers.roomId, roomIds))),
    ]);
  const people = await loadPeople(
    db,
    [...rows, ...originals].map((row) => row.authorId),
  );
  const originalById = new Map(originals.map((row) => [row.id, row]));
  const mentionsOf = groupBy(mentions, (row) => row.messageId);
  const filesOf = groupBy(attachments, (row) => row.messageId);
  const reactionsOf = groupBy(reactions, (row) => row.messageId);
  const membersOf = groupBy(members, (row) => row.roomId);
  return rows.map((row) => {
    const original = refOf(originalById, row.replyToId);
    const deleted = row.deletedAt !== null;
    return {
      id: row.id,
      roomId: row.roomId,
      author: refOf(people, row.authorId),
      text: deleted ? DELETED_TEXT : row.text,
      deleted,
      edited: !deleted && row.editedAt !== null,
      forwarded: row.forwarded,
      pinned: row.pinnedAt !== null,
      sentAt: row.createdAt,
      replyTo: original && {
        id: original.id,
        author: refOf(people, original.authorId),
        text: original.deletedAt ? DELETED_TEXT : original.text,
        deleted: original.deletedAt !== null,
      },
      mentions: (mentionsOf.get(row.id) ?? []).map(({ id, name }) => ({
        id,
        name,
      })),
      attachments: (filesOf.get(row.id) ?? []).map(
        ({ messageId: _messageId, ...file }) => file,
      ),
      reactions: [
        ...groupBy(reactionsOf.get(row.id) ?? [], (item) => item.emoji),
      ].map(([emoji, items]) => ({
        emoji,
        mine: items.some((item) => item.id === viewer.id),
        people: items.map(({ id, name }) => ({ id, name })),
      })),
      unreadMembers: (membersOf.get(row.roomId) ?? []).filter(
        (member) => member.userId !== row.authorId && member.lastRead < row.id,
      ).length,
    };
  });
}
