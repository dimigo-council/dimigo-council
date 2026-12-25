import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { vi } from 'vitest';
import { Permission } from '#/db/schema/index';
import { mockDatabase } from '../../../test/mock-db.ts';
import { TasksService } from './tasks.service.ts';

const viewer = {
  id: '00000000-0000-0000-0000-000000000001',
  name: '이서연',
  permissions: Permission.isStudentCouncil,
  grade: 2,
  class: 2,
};
const assigneeId = '00000000-0000-0000-0000-000000000002';

function taskRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 3,
    title: '포스터 만들기',
    description: '',
    tag: null,
    reviewerId: viewer.id,
    dueNotifiedFor: null,
    activityId: 25,
    assignerId: viewer.id,
    departmentId: null,
    assigneeId,
    startAt: '2026-11-21',
    dueAt: '2026-11-25',
    status: '예정됨',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function withDetail(mock: ReturnType<typeof mockDatabase>, row = taskRow()) {
  return mock
    .on('select', 'tasks', [row])
    .on('select', 'users', [
      { id: viewer.id, name: '이서연' },
      { id: assigneeId, name: '안지호' },
    ])
    .on('select', 'activities', [{ id: 25, title: '수능 응원' }])
    .on('select', 'task_logs', [])
    .on('select', 'chat_rooms', [{ id: 9 }])
    .on('select', 'tasks', [])
    .on('select', 'tasks', [])
    .on('select', 'surveys', []);
}

describe('TasksService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts today in Seoul, ends a week later, opens a chat room and logs the assignment to the activity', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    // 2026-11-20 16:00 UTC is 2026-11-21 01:00 in Seoul.
    vi.setSystemTime(new Date('2026-11-20T16:00:00Z'));
    const mock = withDetail(
      mockDatabase()
        .on('select', 'users', [
          { name: '안지호', permissions: Permission.isStudentCouncil },
        ])
        .on('select', 'activities', [{ status: '추진 중' }])
        .on('select', 'department_members', [{ departmentId: 5 }])
        .on('insert', 'tasks', [taskRow()])
        .on('insert', 'chat_rooms', [])
        .on('insert', 'task_logs', [])
        .on('update', 'tasks', [])
        .on('insert', 'activity_histories', []),
    );
    const task = await new TasksService(mock.database).create(viewer, {
      title: '포스터 만들기',
      activityId: 25,
      assigneeId,
      description: '',
      status: '예정됨',
    });

    expect(mock.queries('insert', 'tasks')[0].arg('values')).toMatchObject({
      startAt: '2026-11-21',
      dueAt: '2026-11-28',
      assignerId: viewer.id,
      assigneeId,
      reviewerId: viewer.id,
      departmentId: 5,
    });
    expect(mock.queries('insert', 'chat_rooms')[0].arg('values')).toEqual({
      taskId: 3,
    });
    expect(mock.executed).toHaveLength(1);
    expect(mock.queries('insert', 'task_logs')[0].arg('values')).toMatchObject({
      kind: '배정',
      text: '이서연이 안지호에게 업무를 배정했어요.',
      status: '예정됨',
    });
    expect(
      mock.queries('insert', 'activity_histories')[0].arg('values'),
    ).toMatchObject({ activityId: 25, kind: '추진', taskId: 3 });
    expect(task).toMatchObject({
      activity: { id: 25, title: '수능 응원' },
      assignee: { id: assigneeId, name: '안지호' },
    });
  });

  it('rejects a due date before the start date and non-council assignees', async () => {
    await expect(
      new TasksService(mockDatabase().database).create(viewer, {
        title: '업무',
        description: '',
        startAt: '2026-11-25',
        dueAt: '2026-11-20',
        status: '예정됨',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const mock = mockDatabase().on('select', 'users', [
      { name: '학생', permissions: 0 },
    ]);
    await expect(
      new TasksService(mock.database).create(viewer, {
        title: '업무',
        description: '',
        assigneeId,
        dueAt: '2099-01-01',
        status: '예정됨',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('makes a recorded status the current status', async () => {
    const mock = withDetail(
      mockDatabase()
        .on('select', 'tasks', [taskRow()])
        .on('insert', 'task_logs', [])
        .on('update', 'tasks', [])
        .on('insert', 'activity_histories', []),
    );
    await new TasksService(mock.database).addLog(viewer, 3, {
      text: '시안을 만들고 있어요.',
      status: '진행 중',
    });
    expect(mock.queries('insert', 'task_logs')[0].arg('values')).toMatchObject({
      kind: '진행 중',
      status: '진행 중',
    });
    expect(mock.queries('update', 'tasks')[0].arg('set')).toEqual({
      status: '진행 중',
    });
  });

  it('keeps 검토 요청 and 완료 to the completion review', async () => {
    const service = (overrides: Record<string, unknown>) =>
      new TasksService(
        mockDatabase().on('select', 'tasks', [taskRow(overrides)]).database,
      );
    for (const status of ['검토 요청', '완료'] as const)
      await expect(
        service({}).addLog(viewer, 3, { text: '끝', status }),
      ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service({ status: '검토 요청' }).addLog(viewer, 3, {
        text: '되돌림',
        status: '진행 중',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service({}).requestReview(viewer, 3, { summary: '끝', fileIds: [] }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service({}).review(viewer, 3, { decision: '완료' }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service({ status: '검토 요청', reviewerId: assigneeId }).review(
        viewer,
        3,
        { decision: '완료' },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('sends a task back to 진행 중 with the reason for 보완 요청', async () => {
    const mock = withDetail(
      mockDatabase()
        .on('select', 'tasks', [taskRow({ status: '검토 요청' })])
        .on('insert', 'task_logs', [])
        .on('update', 'tasks', [])
        .on('insert', 'activity_histories', []),
    );
    await new TasksService(mock.database).review(viewer, 3, {
      decision: '보완 요청',
      reason: '글씨가 작아요.',
    });
    expect(mock.queries('insert', 'task_logs')[0].arg('values')).toMatchObject({
      kind: '보완 요청',
      text: '글씨가 작아요.',
      status: '진행 중',
    });
    expect(mock.executed).toHaveLength(1);
  });

  it('writes edits to the 진행 기록', async () => {
    const mock = withDetail(
      mockDatabase()
        .on('select', 'tasks', [taskRow({ activityId: null })])
        .on('update', 'tasks', [])
        .on('insert', 'task_logs', []),
      taskRow({ activityId: null }),
    );
    await new TasksService(mock.database).update(viewer, 3, {
      title: '포스터 다시 만들기',
      dueAt: '2026-11-27',
    });
    expect(mock.queries('insert', 'task_logs')[0].arg('values')).toMatchObject({
      kind: '수정',
      text: '이서연이 제목을, 마감일을 2026-11-25에서 2026-11-27로 바꿨어요.',
      status: null,
    });
    expect(mock.queries('insert', 'activity_histories')).toHaveLength(0);
  });
});
