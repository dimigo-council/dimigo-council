import { NotFoundException } from '@nestjs/common';
import { vi } from 'vitest';
import { Permission } from '#/db/schema/index';
import type { RealtimeService } from '#/realtime/providers/realtime.service';
import { mockDatabase } from '../../../test/mock-db.ts';
import { ChatMessagesService } from './chat-messages.service.ts';

const viewer = {
  id: '00000000-0000-0000-0000-000000000001',
  name: '이서연',
  permissions: Permission.isStudentCouncil,
  grade: 2,
  class: 2,
};

function setup(memberId: string | null, deletedAt: Date | null = null) {
  const mock = mockDatabase()
    .on('select', 'chat_messages', [
      {
        id: 5,
        roomId: 1,
        authorId: viewer.id,
        text: deletedAt ? '' : '안녕하세요',
        replyToId: null,
        forwarded: false,
        pinnedAt: null,
        editedAt: null,
        deletedAt,
        createdAt: new Date(),
      },
    ])
    .on('select', 'chat_rooms', [
      {
        id: 1,
        name: '회의',
        departmentId: null,
        taskId: null,
        memberId,
        lastReadMessageId: 0,
      },
    ])
    .on('select', 'chat_mentions', [])
    .on('select', 'chat_message_files', [])
    .on('select', 'chat_reactions', [
      { messageId: 5, emoji: '👍', id: viewer.id, name: viewer.name },
    ])
    .on('select', 'chat_members', [])
    .on('select', 'users', [{ id: viewer.id, name: viewer.name }]);
  return new ChatMessagesService(mock.database, {
    publish: vi.fn(),
  } as unknown as RealtimeService);
}

describe('ChatMessagesService.get', () => {
  it('returns one message with its reactions', async () => {
    await expect(setup(viewer.id).get(viewer, 5)).resolves.toMatchObject({
      id: 5,
      text: '안녕하세요',
      deleted: false,
      reactions: [{ emoji: '👍', mine: true }],
    });
  });

  it('returns a deleted message as deleted, but takes no 공감 on it', async () => {
    await expect(
      setup(viewer.id, new Date()).get(viewer, 5),
    ).resolves.toMatchObject({ text: '삭제된 메시지입니다', deleted: true });
    await expect(
      setup(viewer.id, new Date()).setReaction(viewer, 5, '👍', true),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('hides messages of rooms the viewer is not in', async () => {
    await expect(setup(null).get(viewer, 5)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
