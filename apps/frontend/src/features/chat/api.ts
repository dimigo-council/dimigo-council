import { api, type Page } from '../../lib/api.ts';
import type { DepartmentRef, PersonRef } from '../../lib/types.ts';
import type { AttachedFile } from '../activities/api.ts';

/** 채팅 API (백엔드 /chat, 학생회만, 기능 명세서 5.8) */

export interface Room {
  id: number;
  title: string;
  /** 부서 채팅방 */
  department: DepartmentRef | null;
  /** 업무 채팅방 */
  task: { id: number; title: string } | null;
  joined: boolean;
  memberCount: number;
}

export interface RoomSummary extends Room {
  pinned: boolean;
  lastMessage: Pick<
    Message,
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

export interface Reaction {
  emoji: string;
  mine: boolean;
  people: PersonRef[];
}

export interface Message {
  id: number;
  roomId: number;
  author: PersonRef | null;
  text: string;
  deleted: boolean;
  edited: boolean;
  forwarded: boolean;
  pinned: boolean;
  sentAt: string;
  replyTo: {
    id: number;
    author: PersonRef | null;
    text: string;
    deleted: boolean;
  } | null;
  mentions: PersonRef[];
  attachments: AttachedFile[];
  reactions: Reaction[];
  /** 아직 읽지 않은 참여자 수 */
  unreadMembers: number;
}

export interface MessageWindow {
  /** 오래된 순 */
  items: Message[];
  hasBefore: boolean;
  hasAfter: boolean;
  firstUnreadId: number | null;
}

export type AttachmentKind = 'media' | 'file' | 'link';

export interface RoomAttachment {
  messageId: number;
  author: PersonRef | null;
  sentAt: string;
  file: AttachedFile | null;
  link: string | null;
}

const room = (id: number) => `/chat/rooms/${id}`;
const message = (id: number) => `/chat/messages/${id}`;

export const listRooms = () => api<RoomSummary[]>('/chat/rooms');
export const getRoom = (id: string) =>
  api<Room>(`/chat/rooms/${encodeURIComponent(id)}`);
export const createRoom = (body: { name?: string; memberIds: string[] }) =>
  api<Room>('/chat/rooms', { method: 'POST', body });
export const renameRoom = (id: number, name: string) =>
  api<Room>(room(id), { method: 'PATCH', body: { name } });
export const listRoomMembers = (id: number) =>
  api<RoomMember[]>(`${room(id)}/members`);
export const inviteMembers = (id: number, userIds: string[]) =>
  api<Room>(`${room(id)}/members`, { method: 'POST', body: { userIds } });
export const joinRoom = (id: number) =>
  api<Room>(`${room(id)}/members/me`, { method: 'PUT' });
export const leaveRoom = (id: number) =>
  api<void>(`${room(id)}/members/me`, { method: 'DELETE' });
export const pinRoom = (id: number, pinned: boolean) =>
  api<void>(`${room(id)}/pin`, { method: pinned ? 'PUT' : 'DELETE' });

/** 위치를 정하지 않으면 마지막으로 읽은 곳 앞뒤의 메시지가 온다. */
export const getMessages = (
  id: number,
  query: {
    before?: number;
    after?: number;
    around?: number;
    limit?: number;
  } = {},
) => api<MessageWindow>(`${room(id)}/messages`, { query });
export const markRead = (id: number, messageId: number) =>
  api<void>(`${room(id)}/read`, { method: 'PUT', body: { messageId } });
export const listPinned = (id: number) =>
  api<Message[]>(`${room(id)}/pinned-messages`);
export const searchMessages = (
  id: number,
  query: {
    q?: string;
    authorId?: string;
    from?: string;
    to?: string;
    pageSize: number;
  },
) => api<Page<Message>>(`${room(id)}/search`, { query });
export const listAttachments = (
  id: number,
  query: { kind: AttachmentKind; page: number; pageSize: number },
) => api<Page<RoomAttachment>>(`${room(id)}/attachments`, { query });

export interface NewMessage {
  text: string;
  replyToId?: number;
  mentionIds: string[];
  fileIds: string[];
}

export const postMessage = (id: number, body: NewMessage) =>
  api<Message>(`${room(id)}/messages`, { method: 'POST', body });
export const getMessage = (id: number) => api<Message>(message(id));
export const editMessage = (
  id: number,
  body: { text: string; mentionIds: string[] },
) => api<Message>(message(id), { method: 'PATCH', body });
export const deleteMessage = (id: number) =>
  api<void>(message(id), { method: 'DELETE' });
export const forwardMessage = (id: number, roomId: number) =>
  api<Message>(`${message(id)}/forward`, { method: 'POST', body: { roomId } });
export const setReaction = (id: number, emoji: string, on: boolean) =>
  api<Message>(`${message(id)}/reactions/${encodeURIComponent(emoji)}`, {
    method: on ? 'PUT' : 'DELETE',
  });
export const setPinned = (id: number, pinned: boolean) =>
  api<Message>(`${message(id)}/pin`, { method: pinned ? 'PUT' : 'DELETE' });

export const previewLink = (url: string) =>
  api<{ url: string; title: string | null; image: string | null }>(
    '/chat/link-preview',
    { query: { url } },
  );

/** 본문의 링크. 뒤에 붙은 문장 부호는 뺀다 (서버의 linksIn과 같다). */
const LINK = /https?:\/\/[!#-&(-;=?-~]+/gi;
export const cleanLink = (url: string) => url.replace(/[.,!?;:)\]}]+$/, '');
export const linkPattern = () => new RegExp(LINK);

/** 목록과 답글에 한 줄로 보일 내용 */
export function summaryOf({
  text,
  attachments,
}: Pick<Message, 'text'> & { attachments?: AttachedFile[] }) {
  if (text || !attachments?.length) return text || '파일';
  const media = attachments.every((file) =>
    /^(image|video)\//.test(file.mimeType),
  );
  return media ? '사진을 보냈어요' : '파일을 보냈어요';
}
