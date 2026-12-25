import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gt,
  gte,
  isNotNull,
  isNull,
  lt,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { startOfDay, startOfNextDay } from '#/common/dates';
import { offsetOf, pageOf, type Page } from '#/common/pagination';
import { loadPeople, refOf, type PersonRef } from '#/common/people';
import { containsText } from '#/common/search';
import { isAdmin, type Viewer } from '#/common/viewer';
import { DatabaseService, type Db, type Tx } from '#/db/database.service';
import {
  chatMembers,
  chatMentions,
  chatMessageFiles,
  chatMessages,
  chatReactions,
  files,
} from '#/db/schema/index';
import {
  attachedFileColumns,
  checkOwnFiles,
  type AttachedFile,
} from '#/files/attachments';
import { notify } from '#/notifications/notify';
import { RealtimeService } from '#/realtime/providers/realtime.service';
import { memberIdsOf, openRoom } from '../chat.access.ts';
import { isEmoji, linksIn } from '../chat.policy.ts';
import type {
  EditMessageDto,
  ForwardDto,
  MessageSearchQuery,
  MessagesQuery,
  PostMessageDto,
  RoomAttachmentsQuery,
} from '../dto/chat.dto.ts';
import {
  messageViews,
  type MessageRow,
  type MessageView,
} from './message-views.ts';

export interface MessageWindow {
  /** Oldest first. */
  items: MessageView[];
  hasBefore: boolean;
  hasAfter: boolean;
  /** The first message the viewer has not read, wherever it is in the room. */
  firstUnreadId: number | null;
}

/** An item in 모아보기, with the message to go back to. */
export interface RoomAttachment {
  messageId: number;
  author: PersonRef | null;
  sentAt: Date;
  file: AttachedFile | null;
  link: string | null;
}

const LINK = sql`${chatMessages.text} ~* 'https?://'`;
const MEDIA = sql`${files.mimeType} ~ '^(image|video)/'`;

@Injectable()
export class ChatMessagesService {
  constructor(
    private readonly database: DatabaseService,
    private readonly realtime: RealtimeService,
  ) {}

  private get db(): Db {
    return this.database.db;
  }

  /** CHT-R2 */
  async list(
    viewer: Viewer,
    roomId: number,
    query: MessagesQuery,
  ): Promise<MessageWindow> {
    const room = await openRoom(this.db, viewer, roomId);
    const inRoom = eq(chatMessages.roomId, roomId);
    const older = (where: SQL | undefined, limit: number) =>
      this.db
        .select()
        .from(chatMessages)
        .where(and(inRoom, where))
        .orderBy(desc(chatMessages.id))
        .limit(limit);
    const newer = (where: SQL | undefined, limit: number) =>
      this.db
        .select()
        .from(chatMessages)
        .where(and(inRoom, where))
        .orderBy(asc(chatMessages.id))
        .limit(limit);

    let rows: MessageRow[];
    if (query.before !== undefined)
      rows = (
        await older(lt(chatMessages.id, query.before), query.limit)
      ).reverse();
    else if (query.after !== undefined)
      rows = await newer(gt(chatMessages.id, query.after), query.limit);
    else {
      const center = query.around ?? room.lastReadMessageId;
      const half = Math.floor(query.limit / 2);
      const [before, after] = await Promise.all([
        older(lte(chatMessages.id, center), half),
        newer(gt(chatMessages.id, center), query.limit - half),
      ]);
      rows = [...before.reverse(), ...after];
    }

    const first = rows[0]?.id ?? query.before ?? query.after ?? 0;
    const last = rows.at(-1)?.id ?? query.after ?? query.before ?? 0;
    const [items, before, after, unread] = await Promise.all([
      messageViews(this.db, viewer, rows),
      older(lt(chatMessages.id, first), 1),
      newer(gt(chatMessages.id, last), 1),
      room.joined
        ? newer(
            and(
              gt(chatMessages.id, room.lastReadMessageId),
              isNull(chatMessages.deletedAt),
              sql`${chatMessages.authorId} IS DISTINCT FROM ${viewer.id}`,
            ),
            1,
          )
        : Promise.resolve([]),
    ]);
    return {
      items,
      hasBefore: before.length > 0,
      hasAfter: after.length > 0,
      firstUnreadId: unread[0]?.id ?? null,
    };
  }

  /** Moves the viewer's read position forward. */
  async markRead(
    viewer: Viewer,
    roomId: number,
    messageId: number,
  ): Promise<void> {
    await openRoom(this.db, viewer, roomId);
    const moved = await this.db
      .update(chatMembers)
      .set({
        lastReadMessageId: sql`least(${messageId}::int, (SELECT coalesce(max(${chatMessages.id}), 0) FROM ${chatMessages} WHERE ${chatMessages.roomId} = ${roomId}))`,
      })
      .where(
        and(
          eq(chatMembers.roomId, roomId),
          eq(chatMembers.userId, viewer.id),
          lt(chatMembers.lastReadMessageId, messageId),
        ),
      )
      .returning({ roomId: chatMembers.roomId });
    if (moved.length > 0)
      this.realtime.publish(await memberIdsOf(this.db, roomId), {
        type: 'chat.room',
        roomId,
      });
  }

  private async changed(roomId: number, messageId: number): Promise<void> {
    this.realtime.publish(await memberIdsOf(this.db, roomId), {
      type: 'chat.message',
      roomId,
      messageId,
    });
  }

  private async view(viewer: Viewer, id: number): Promise<MessageView> {
    const rows = await this.db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.id, id));
    const [view] = await messageViews(this.db, viewer, rows);
    if (!view) throw new NotFoundException('Message not found');
    return view;
  }

  private async insert(
    tx: Tx,
    viewer: Viewer,
    values: Pick<MessageRow, 'roomId' | 'text'> &
      Partial<Pick<MessageRow, 'replyToId' | 'forwarded'>>,
    fileIds: string[],
  ): Promise<number> {
    const [created] = await tx
      .insert(chatMessages)
      .values({ ...values, authorId: viewer.id })
      .returning({ id: chatMessages.id });
    if (fileIds.length > 0)
      await tx.insert(chatMessageFiles).values(
        fileIds.map((fileId, position) => ({
          messageId: created.id,
          fileId,
          position,
        })),
      );
    // Whoever sends a message has read the room up to it.
    await tx
      .update(chatMembers)
      .set({ lastReadMessageId: created.id })
      .where(
        and(
          eq(chatMembers.roomId, values.roomId),
          eq(chatMembers.userId, viewer.id),
        ),
      );
    return created.id;
  }

  /** CHT-C3: saves the mentions and notifies those who were not mentioned before. */
  private async setMentions(
    tx: Tx,
    viewer: Viewer,
    message: { id: number; roomId: number },
    userIds: string[],
  ): Promise<void> {
    if (userIds.length > 0) {
      const members = new Set(await memberIdsOf(tx, message.roomId));
      if (userIds.some((id) => !members.has(id)))
        throw new BadRequestException('Only participants can be mentioned');
    }
    const removed = await tx
      .delete(chatMentions)
      .where(eq(chatMentions.messageId, message.id))
      .returning({ userId: chatMentions.userId });
    if (userIds.length === 0) return;
    await tx
      .insert(chatMentions)
      .values(userIds.map((userId) => ({ messageId: message.id, userId })));
    const before = new Set(removed.map((row) => row.userId));
    await notify(tx, {
      type: '멘션',
      to: userIds.filter((id) => !before.has(id)),
      actorId: viewer.id,
      summary: `${viewer.name ?? '학생회'}님이 채팅에서 나를 멘션했어요.`,
      target: { type: 'chatMessage', id: message.id },
    });
  }

  /** CHT-C2 to CHT-C4 */
  async post(
    viewer: Viewer,
    roomId: number,
    dto: PostMessageDto,
  ): Promise<MessageView> {
    await openRoom(this.db, viewer, roomId);
    const id = await this.db.transaction(async (tx) => {
      if (dto.replyToId !== undefined) {
        const [original] = await tx
          .select({ id: chatMessages.id })
          .from(chatMessages)
          .where(
            and(
              eq(chatMessages.id, dto.replyToId),
              eq(chatMessages.roomId, roomId),
              isNull(chatMessages.deletedAt),
            ),
          );
        if (!original)
          throw new BadRequestException('The message to reply to is gone');
      }
      await checkOwnFiles(tx, viewer, dto.fileIds);
      const messageId = await this.insert(
        tx,
        viewer,
        { roomId, text: dto.text, replyToId: dto.replyToId ?? null },
        dto.fileIds,
      );
      await this.setMentions(
        tx,
        viewer,
        { id: messageId, roomId },
        dto.mentionIds,
      );
      return messageId;
    });
    await this.changed(roomId, id);
    return this.view(viewer, id);
  }

  /** One message, to show again after a `chat.message` event. A deleted one keeps its place. */
  async get(viewer: Viewer, id: number): Promise<MessageView> {
    const row = await this.findReadable(viewer, id);
    const [view] = await messageViews(this.db, viewer, [row]);
    return view;
  }

  /** A message in a room the viewer may read, deleted or not. */
  private async findReadable(viewer: Viewer, id: number): Promise<MessageRow> {
    const [row] = await this.db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.id, id))
      .limit(1);
    if (!row) throw new NotFoundException('Message not found');
    // A room the viewer is not in answers the same way as a missing message.
    await openRoom(this.db, viewer, row.roomId).catch(() => {
      throw new NotFoundException('Message not found');
    });
    return row;
  }

  /** A message the viewer may act on: readable and not deleted. */
  private async findMessage(viewer: Viewer, id: number): Promise<MessageRow> {
    const row = await this.findReadable(viewer, id);
    if (row.deletedAt) throw new NotFoundException('Message not found');
    return row;
  }

  private async findOwn(viewer: Viewer, id: number): Promise<MessageRow> {
    const row = await this.findMessage(viewer, id);
    if (row.authorId !== viewer.id && !isAdmin(viewer))
      throw new ForbiddenException('Only the author can change the message');
    return row;
  }

  /** CHT-U2 */
  async edit(
    viewer: Viewer,
    id: number,
    dto: EditMessageDto,
  ): Promise<MessageView> {
    const row = await this.findOwn(viewer, id);
    await this.db.transaction(async (tx) => {
      if (dto.text === '') {
        const attached = await tx
          .select({ fileId: chatMessageFiles.fileId })
          .from(chatMessageFiles)
          .where(eq(chatMessageFiles.messageId, id))
          .limit(1);
        if (attached.length === 0)
          throw new BadRequestException('Write a message or attach a file');
      }
      const updated = await tx
        .update(chatMessages)
        .set({ text: dto.text, editedAt: new Date() })
        .where(and(eq(chatMessages.id, id), isNull(chatMessages.deletedAt)))
        .returning({ id: chatMessages.id });
      if (updated.length === 0)
        throw new NotFoundException('Message not found');
      await this.setMentions(tx, viewer, row, dto.mentionIds);
    });
    await this.changed(row.roomId, id);
    return this.view(viewer, id);
  }

  /** CHT-D1. The empty row keeps the place of its replies. */
  async remove(viewer: Viewer, id: number): Promise<void> {
    const row = await this.findOwn(viewer, id);
    await this.db.transaction(async (tx) => {
      await tx
        .update(chatMessages)
        .set({ text: '', deletedAt: new Date(), pinnedAt: null })
        .where(eq(chatMessages.id, id));
      await tx
        .delete(chatMessageFiles)
        .where(eq(chatMessageFiles.messageId, id));
      await tx.delete(chatMentions).where(eq(chatMentions.messageId, id));
      await tx.delete(chatReactions).where(eq(chatReactions.messageId, id));
    });
    await this.changed(row.roomId, id);
  }

  /** CHT-C6. The viewer must be in both rooms. */
  async forward(
    viewer: Viewer,
    id: number,
    dto: ForwardDto,
  ): Promise<MessageView> {
    const row = await this.findMessage(viewer, id);
    await openRoom(this.db, viewer, dto.roomId);
    const attached = await this.db
      .select({ fileId: chatMessageFiles.fileId })
      .from(chatMessageFiles)
      .where(eq(chatMessageFiles.messageId, id))
      .orderBy(asc(chatMessageFiles.position));
    let fileIds = attached.map((item) => item.fileId);
    if (dto.fileIds) {
      if (
        dto.fileIds.length === 0 ||
        dto.fileIds.some((fileId) => !fileIds.includes(fileId))
      )
        throw new BadRequestException('File not found');
      fileIds = dto.fileIds;
    }
    const newId = await this.db.transaction((tx) =>
      this.insert(
        tx,
        viewer,
        {
          roomId: dto.roomId,
          text: dto.fileIds ? '' : row.text,
          forwarded: true,
        },
        fileIds,
      ),
    );
    await this.changed(dto.roomId, newId);
    return this.view(viewer, newId);
  }

  /** CHT-C5. The pinned message is the same row, so both places share it. */
  async setReaction(
    viewer: Viewer,
    id: number,
    emoji: string,
    on: boolean,
  ): Promise<MessageView> {
    if (!isEmoji(emoji)) throw new BadRequestException('Send one emoji');
    const row = await this.findMessage(viewer, id);
    if (on)
      await this.db
        .insert(chatReactions)
        .values({ messageId: id, userId: viewer.id, emoji })
        .onConflictDoNothing();
    else
      await this.db
        .delete(chatReactions)
        .where(
          and(
            eq(chatReactions.messageId, id),
            eq(chatReactions.userId, viewer.id),
            eq(chatReactions.emoji, emoji),
          ),
        );
    await this.changed(row.roomId, id);
    return this.view(viewer, id);
  }

  /** CHT-C7: any participant pins and unpins. */
  async setPinned(
    viewer: Viewer,
    id: number,
    pinned: boolean,
  ): Promise<MessageView> {
    const row = await this.findMessage(viewer, id);
    await this.db
      .update(chatMessages)
      .set({ pinnedAt: pinned ? (row.pinnedAt ?? new Date()) : null })
      .where(and(eq(chatMessages.id, id), isNull(chatMessages.deletedAt)));
    await this.changed(row.roomId, id);
    return this.view(viewer, id);
  }

  /** Pinned messages, the latest pin first. */
  async listPinned(viewer: Viewer, roomId: number): Promise<MessageView[]> {
    await openRoom(this.db, viewer, roomId);
    const rows = await this.db
      .select()
      .from(chatMessages)
      .where(
        and(eq(chatMessages.roomId, roomId), isNotNull(chatMessages.pinnedAt)),
      )
      .orderBy(desc(chatMessages.pinnedAt));
    return messageViews(this.db, viewer, rows);
  }

  /** CHT-R5, newest first. */
  async search(
    viewer: Viewer,
    roomId: number,
    query: MessageSearchQuery,
  ): Promise<Page<MessageView>> {
    await openRoom(this.db, viewer, roomId);
    const where = and(
      eq(chatMessages.roomId, roomId),
      isNull(chatMessages.deletedAt),
      query.q ? this.mentionsWord(query.q) : undefined,
      query.authorId ? eq(chatMessages.authorId, query.authorId) : undefined,
      query.from
        ? gte(chatMessages.createdAt, startOfDay(query.from))
        : undefined,
      query.to
        ? lt(chatMessages.createdAt, startOfNextDay(query.to))
        : undefined,
    );
    const rows = await this.db
      .select()
      .from(chatMessages)
      .where(where)
      .orderBy(desc(chatMessages.id))
      .limit(query.pageSize)
      .offset(offsetOf(query));
    const [{ total }] = await this.db
      .select({ total: count() })
      .from(chatMessages)
      .where(where);
    return pageOf(await messageViews(this.db, viewer, rows), total, query);
  }

  private mentionsWord(word: string): SQL | undefined {
    return or(
      containsText(chatMessages.text, word),
      exists(
        this.db
          .select({ fileId: files.id })
          .from(chatMessageFiles)
          .innerJoin(files, eq(files.id, chatMessageFiles.fileId))
          .where(
            and(
              eq(chatMessageFiles.messageId, chatMessages.id),
              containsText(files.name, word),
            ),
          ),
      ),
    );
  }

  /** CHT-R4, newest first. For links, `total` counts messages with links. */
  async listAttachments(
    viewer: Viewer,
    roomId: number,
    query: RoomAttachmentsQuery,
  ): Promise<Page<RoomAttachment>> {
    await openRoom(this.db, viewer, roomId);
    const inRoom = and(
      eq(chatMessages.roomId, roomId),
      isNull(chatMessages.deletedAt),
    );
    if (query.kind === 'link') {
      const where = and(inRoom, LINK);
      const rows = await this.db
        .select()
        .from(chatMessages)
        .where(where)
        .orderBy(desc(chatMessages.id))
        .limit(query.pageSize)
        .offset(offsetOf(query));
      const [{ total }] = await this.db
        .select({ total: count() })
        .from(chatMessages)
        .where(where);
      const people = await loadPeople(
        this.db,
        rows.map((row) => row.authorId),
      );
      return pageOf(
        rows.flatMap((row) =>
          linksIn(row.text).map((link) => ({
            messageId: row.id,
            author: refOf(people, row.authorId),
            sentAt: row.createdAt,
            file: null,
            link,
          })),
        ),
        total,
        query,
      );
    }
    const where = and(
      inRoom,
      query.kind === 'media' ? MEDIA : sql`NOT ${MEDIA}`,
    );
    const rows = await this.db
      .select({
        messageId: chatMessages.id,
        authorId: chatMessages.authorId,
        sentAt: chatMessages.createdAt,
        file: attachedFileColumns,
      })
      .from(chatMessageFiles)
      .innerJoin(chatMessages, eq(chatMessages.id, chatMessageFiles.messageId))
      .innerJoin(files, eq(files.id, chatMessageFiles.fileId))
      .where(where)
      .orderBy(desc(chatMessages.id), asc(chatMessageFiles.position))
      .limit(query.pageSize)
      .offset(offsetOf(query));
    const [{ total }] = await this.db
      .select({ total: count() })
      .from(chatMessageFiles)
      .innerJoin(chatMessages, eq(chatMessages.id, chatMessageFiles.messageId))
      .innerJoin(files, eq(files.id, chatMessageFiles.fileId))
      .where(where);
    const people = await loadPeople(
      this.db,
      rows.map((row) => row.authorId),
    );
    return pageOf(
      rows.map(({ authorId, ...row }) => ({
        ...row,
        author: refOf(people, authorId),
        link: null,
      })),
      total,
      query,
    );
  }
}
