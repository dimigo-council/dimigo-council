import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { CalendarController } from '../src/calendar/controllers/calendar.controller.ts';
import { CalendarService } from '../src/calendar/providers/calendar.service.ts';
import {
  ChatMessagesController,
  ChatRoomsController,
} from '../src/chat/controllers/chat.controller.ts';
import { ChatMessagesService } from '../src/chat/providers/chat-messages.service.ts';
import { ChatRoomsService } from '../src/chat/providers/chat-rooms.service.ts';
import { LinkPreviewService } from '../src/chat/providers/link-preview.service.ts';
import { NotificationsController } from '../src/notifications/controllers/notifications.controller.ts';
import { NotificationsService } from '../src/notifications/providers/notifications.service.ts';
import { SearchController } from '../src/search/controllers/search.controller.ts';
import { SearchService } from '../src/search/providers/search.service.ts';
import { bearerTokens, createApp, ids } from './e2e-helpers.ts';

describe('chat, calendar, notification and search routes (e2e)', () => {
  let app: INestApplication<App>;
  let tokens: Awaited<ReturnType<typeof bearerTokens>>;
  const calendar = {
    list: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue({ id: 1 }),
  };
  const rooms = {
    list: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue({ id: 1 }),
  };
  const messages = {
    list: vi.fn().mockResolvedValue({ items: [] }),
    post: vi.fn().mockResolvedValue({ id: 1 }),
  };
  const notifications = {
    list: vi.fn().mockResolvedValue({ items: [] }),
    setPreference: vi.fn().mockResolvedValue([]),
  };
  const search = { search: vi.fn().mockResolvedValue({ items: [] }) };

  beforeAll(async () => {
    tokens = await bearerTokens();
    app = await createApp(
      [
        CalendarController,
        ChatRoomsController,
        ChatMessagesController,
        NotificationsController,
        SearchController,
      ],
      [
        { provide: CalendarService, useValue: calendar },
        { provide: ChatRoomsService, useValue: rooms },
        { provide: ChatMessagesService, useValue: messages },
        { provide: LinkPreviewService, useValue: {} },
        { provide: NotificationsService, useValue: notifications },
        { provide: SearchService, useValue: search },
      ],
    );
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('keeps chat and the calendar from visitors and roster admins', async () => {
    for (const token of [tokens.student, tokens.roster])
      for (const [method, path] of [
        ['get', '/chat/rooms'],
        ['post', '/chat/rooms'],
        ['get', '/chat/rooms/1/messages'],
        ['get', '/chat/messages/1'],
        ['patch', '/chat/messages/1'],
        ['get', '/chat/link-preview?url=https://example.com'],
        ['get', '/calendar?from=2026-12-01&to=2026-12-31'],
        ['get', '/calendar/events/1'],
      ] as const)
        await request(app.getHttpServer())
          [method](path)
          .set('Authorization', token)
          .expect(403);
  });

  it('validates messages and cursors', async () => {
    const send = (body: object) =>
      request(app.getHttpServer())
        .post('/chat/rooms/1/messages')
        .set('Authorization', tokens.council)
        .send(body);
    await send({ text: '  ' }).expect(400);
    await send({ text: '안녕하세요' }).expect(201);
    expect(messages.post).toHaveBeenCalledWith(
      expect.objectContaining({ id: ids.council }),
      1,
      { text: '안녕하세요', mentionIds: [], fileIds: [] },
    );
    await request(app.getHttpServer())
      .get('/chat/rooms/1/messages?before=3&after=1')
      .set('Authorization', tokens.council)
      .expect(400);
  });

  it('lets only the 서비스 관리자 add events', async () => {
    const event = {
      title: '정기 회의',
      time: { allDay: true, start: '2026-12-28', end: '2026-12-28' },
    };
    const add = (token: string, body: object) =>
      request(app.getHttpServer())
        .post('/calendar/events')
        .set('Authorization', token)
        .send(body);
    await add(tokens.council, event).expect(403);
    await add(tokens.admin, {
      ...event,
      time: { ...event.time, end: '2026-12-27' },
    }).expect(400);
    await add(tokens.admin, event).expect(201);
  });

  it('opens notifications and search to every signed-in user', async () => {
    await request(app.getHttpServer()).get('/search?q=급식').expect(401);
    await request(app.getHttpServer())
      .get('/search?q=급식&type=활동 기록&from=2026-12-01')
      .set('Authorization', tokens.student)
      .expect(200);
    expect(search.search).toHaveBeenCalledWith(expect.anything(), {
      q: '급식',
      type: '활동 기록',
      from: '2026-12-01',
      page: 1,
      pageSize: 20,
    });
    await request(app.getHttpServer())
      .get('/search?q= ')
      .set('Authorization', tokens.student)
      .expect(400);
    await request(app.getHttpServer())
      .get('/notifications?unread=true')
      .set('Authorization', tokens.student)
      .expect(200);
    await request(app.getHttpServer())
      .patch('/notifications/preferences')
      .set('Authorization', tokens.student)
      .send({ feature: '이메일', enabled: true })
      .expect(400);
  });
});
