import { z } from 'zod';
import { queryRowId, rowId } from '#/common/ids';
import { paginationQuerySchema } from '#/common/pagination';

const roomName = z.string().trim().min(1).max(60);
const userIds = z
  .array(z.uuid())
  .max(200)
  .transform((ids) => [...new Set(ids)]);
const fileIds = z
  .array(z.uuid())
  .max(20)
  .transform((ids) => [...new Set(ids)]);
const text = z.string().trim().max(5000);

/** CHT-C1. The name may be left out for a room with one other person. */
export const createRoomDtoSchema = z.object({
  name: roomName.optional(),
  memberIds: userIds,
});
export type CreateRoomDto = z.infer<typeof createRoomDtoSchema>;

export const renameRoomDtoSchema = z.object({ name: roomName });
export type RenameRoomDto = z.infer<typeof renameRoomDtoSchema>;

export const inviteDtoSchema = z.object({ userIds });
export type InviteDto = z.infer<typeof inviteDtoSchema>;

/** CHT-C2 to CHT-C4 */
export const postMessageDtoSchema = z
  .object({
    text: text.default(''),
    replyToId: rowId.optional(),
    /** 멘션한 참여자 */
    mentionIds: userIds.default([]),
    fileIds: fileIds.default([]),
  })
  .refine((value) => value.text !== '' || value.fileIds.length > 0, {
    message: 'Write a message or attach a file',
  });
export type PostMessageDto = z.infer<typeof postMessageDtoSchema>;

export const editMessageDtoSchema = z.object({
  text,
  mentionIds: userIds.default([]),
});
export type EditMessageDto = z.infer<typeof editMessageDtoSchema>;

/** CHT-C6. With fileIds, only those files are sent, without the text. */
export const forwardDtoSchema = z.object({
  roomId: rowId,
  fileIds: fileIds.optional(),
});
export type ForwardDto = z.infer<typeof forwardDtoSchema>;

export const readDtoSchema = z.object({ messageId: rowId });
export type ReadDto = z.infer<typeof readDtoSchema>;

/**
 * CHT-R2. Without a cursor, the messages around the last read position.
 * `around` opens a message from a notification, a pin or a search result.
 */
export const messagesQuerySchema = z
  .object({
    before: queryRowId.optional(),
    after: queryRowId.optional(),
    around: queryRowId.optional(),
    limit: z.coerce.number().int().min(2).max(100).default(50),
  })
  .refine(
    ({ before, after, around }) =>
      [before, after, around].filter((value) => value !== undefined).length <=
      1,
    { message: 'Use one of before, after and around' },
  );
export type MessagesQuery = z.infer<typeof messagesQuerySchema>;

/** CHT-R5. Dates are Seoul calendar days, both included. */
export const messageSearchQuerySchema = paginationQuerySchema
  .extend({
    q: z.string().trim().min(1).max(80).optional(),
    authorId: z.uuid().optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .refine(({ q, authorId, from, to }) => q || authorId || from || to, {
    message: 'Search by word, sender or date',
  });
export type MessageSearchQuery = z.infer<typeof messageSearchQuerySchema>;

/** CHT-R4 */
export const roomAttachmentsQuerySchema = paginationQuerySchema.extend({
  kind: z.enum(['media', 'file', 'link']),
});
export type RoomAttachmentsQuery = z.infer<typeof roomAttachmentsQuerySchema>;

export const linkPreviewQuerySchema = z.object({
  url: z.url({ protocol: /^https?$/ }).max(2048),
});
export type LinkPreviewQuery = z.infer<typeof linkPreviewQuerySchema>;
