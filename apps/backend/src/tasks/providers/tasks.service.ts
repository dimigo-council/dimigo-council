import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, count, eq, inArray, ne, type SQL } from 'drizzle-orm';
import { PG_FOREIGN_KEY_VIOLATION, mapPgError } from '#/common/database-errors';
import { addDays, todayInSeoul } from '#/common/dates';
import { withIGa, withRo } from '#/common/korean';
import { offsetOf, pageOf, type Page } from '#/common/pagination';
import {
  departmentIdOf,
  loadCouncilMember,
  loadDepartments,
  loadPeople,
  refOf,
  type DepartmentRef,
  type PersonRef,
} from '#/common/people';
import type { Viewer } from '#/common/viewer';
import { DatabaseService, type Db, type Tx } from '#/db/database.service';
import {
  activities,
  activityHistories,
  chatRooms,
  surveys,
  taskFiles,
  taskLogs,
  tasks,
  type TaskLogKind,
  type TaskStatus,
} from '#/db/schema/index';
import {
  attachmentsOf,
  checkOwnFiles,
  participatesInTask,
  type AttachedFile,
} from '#/files/attachments';
import { notify } from '#/notifications/notify';
import type {
  CreateTaskDto,
  ReviewDto,
  ReviewRequestDto,
  TaskListQuery,
  TaskLogDto,
  UpdateTaskDto,
} from '../dto/tasks.dto.ts';
import {
  canChangeProgress,
  canDecide,
  canRequestReview,
  canReview,
  isInProgress,
} from '../tasks.policy.ts';

type TaskRow = typeof tasks.$inferSelect;

export interface TaskLogEntry {
  id: number;
  at: Date;
  kind: TaskLogKind;
  text: string;
  status: TaskStatus | null;
  createdBy: PersonRef | null;
}

export interface TaskSummary {
  id: number;
  title: string;
  tag: string | null;
  activity: { id: number; title: string } | null;
  assigner: PersonRef | null;
  department: DepartmentRef | null;
  assignee: PersonRef | null;
  reviewer: PersonRef | null;
  startAt: string;
  dueAt: string;
  status: TaskStatus;
}

export interface TaskDetail extends TaskSummary {
  description: string;
  logs: TaskLogEntry[];
  /** The 업무 채팅방. */
  chatRoomId: number | null;
  /** 첨부 자료 for 업무 참여자; null for others. */
  attachments: AttachedFile[] | null;
  /** Other tasks and the surveys of the linked activity. */
  activityTasks: { id: number; title: string; status: TaskStatus }[];
  activitySurveys: { id: number; title: string }[];
}

function displayName(person: { name: string | null }): string {
  return person.name ?? '학생회';
}

@Injectable()
export class TasksService {
  constructor(private readonly database: DatabaseService) {}

  private get db(): Db {
    return this.database.db;
  }

  private async summaries(rows: TaskRow[]): Promise<TaskSummary[]> {
    if (rows.length === 0) return [];
    const activityIds = [
      ...new Set(
        rows.flatMap((row) => (row.activityId ? [row.activityId] : [])),
      ),
    ];
    const [people, departmentRefs, linked] = await Promise.all([
      loadPeople(
        this.db,
        rows.flatMap((row) => [row.assignerId, row.assigneeId, row.reviewerId]),
      ),
      loadDepartments(
        this.db,
        rows.map((row) => row.departmentId),
      ),
      activityIds.length
        ? this.db
            .select({ id: activities.id, title: activities.title })
            .from(activities)
            .where(inArray(activities.id, activityIds))
        : Promise.resolve([]),
    ]);
    const activityRefs = new Map(linked.map((item) => [item.id, item]));
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      tag: row.tag,
      activity: refOf(activityRefs, row.activityId),
      assigner: refOf(people, row.assignerId),
      department: refOf(departmentRefs, row.departmentId),
      assignee: refOf(people, row.assigneeId),
      reviewer: refOf(people, row.reviewerId),
      startAt: row.startAt,
      dueAt: row.dueAt,
      status: row.status,
    }));
  }

  /** TSK-R1 업무 보드 and HOM-07 나의 업무, ordered by due date. */
  async list(viewer: Viewer, query: TaskListQuery): Promise<Page<TaskSummary>> {
    const where: SQL | undefined = and(
      query.status ? eq(tasks.status, query.status) : undefined,
      query.activityId != null
        ? eq(tasks.activityId, query.activityId)
        : undefined,
      query.departmentId != null
        ? eq(tasks.departmentId, query.departmentId)
        : undefined,
      query.mine ? eq(tasks.assigneeId, viewer.id) : undefined,
      query.open === undefined
        ? undefined
        : query.open
          ? ne(tasks.status, '완료')
          : eq(tasks.status, '완료'),
    );
    const rows = await this.db
      .select()
      .from(tasks)
      .where(where)
      .orderBy(asc(tasks.dueAt), asc(tasks.id))
      .limit(query.pageSize)
      .offset(offsetOf(query));
    const [{ total }] = await this.db
      .select({ total: count() })
      .from(tasks)
      .where(where);
    return pageOf(await this.summaries(rows), total, query);
  }

  private async findRow(id: number): Promise<TaskRow> {
    const [row] = await this.db
      .select()
      .from(tasks)
      .where(eq(tasks.id, id))
      .limit(1);
    if (!row) throw new NotFoundException('Task not found');
    return row;
  }

  /** The task with its row locked, so two status changes cannot both apply. */
  private async lockRow(id: number, tx: Tx): Promise<TaskRow> {
    const [row] = await tx
      .select()
      .from(tasks)
      .where(eq(tasks.id, id))
      .limit(1)
      .for('update');
    if (!row) throw new NotFoundException('Task not found');
    return row;
  }

  private async participates(viewer: Viewer, id: number): Promise<boolean> {
    const [row] = await this.db
      .select({ id: tasks.id })
      .from(tasks)
      .where(and(eq(tasks.id, id), participatesInTask(this.db, viewer)))
      .limit(1);
    return row !== undefined;
  }

  /** TSK-R2 */
  async get(viewer: Viewer, id: number): Promise<TaskDetail> {
    const row = await this.findRow(id);
    const [
      [summary],
      logs,
      [room],
      participates,
      activityTasks,
      activitySurveys,
    ] = await Promise.all([
      this.summaries([row]),
      this.db
        .select({
          id: taskLogs.id,
          at: taskLogs.at,
          kind: taskLogs.kind,
          text: taskLogs.text,
          status: taskLogs.status,
          createdById: taskLogs.createdById,
        })
        .from(taskLogs)
        .where(eq(taskLogs.taskId, id))
        .orderBy(asc(taskLogs.at), asc(taskLogs.id)),
      this.db
        .select({ id: chatRooms.id })
        .from(chatRooms)
        .where(eq(chatRooms.taskId, id)),
      this.participates(viewer, id),
      row.activityId
        ? this.db
            .select({ id: tasks.id, title: tasks.title, status: tasks.status })
            .from(tasks)
            .where(and(eq(tasks.activityId, row.activityId), ne(tasks.id, id)))
            .orderBy(asc(tasks.dueAt), asc(tasks.id))
        : Promise.resolve([]),
      row.activityId
        ? this.db
            .select({ id: surveys.id, title: surveys.title })
            .from(surveys)
            .where(
              and(
                eq(surveys.activityId, row.activityId),
                eq(surveys.stage, 'published'),
              ),
            )
            .orderBy(asc(surveys.id))
        : Promise.resolve([]),
    ]);
    const authors = await loadPeople(
      this.db,
      logs.map((log) => log.createdById),
    );
    return {
      ...summary,
      description: row.description,
      logs: logs.map(({ createdById, ...log }) => ({
        ...log,
        createdBy: refOf(authors, createdById),
      })),
      chatRoomId: room?.id ?? null,
      attachments: participates
        ? ((await attachmentsOf(this.db, [id])).get(id) ?? [])
        : null,
      activityTasks,
      activitySurveys,
    };
  }

  /**
   * Adds a 진행 기록, makes its status the task's current status (TSK-C2), and
   * copies it to the linked activity's 추진 이력 (기능 명세서 5.3 추진 이력).
   */
  private async log(
    db: Tx,
    viewer: Viewer,
    task: Pick<TaskRow, 'id' | 'title' | 'activityId'>,
    entry: { kind: TaskLogKind; text: string; status?: TaskStatus },
  ): Promise<void> {
    const at = new Date();
    await db.insert(taskLogs).values({
      taskId: task.id,
      kind: entry.kind,
      text: entry.text,
      status: entry.status ?? null,
      createdById: viewer.id,
      at,
    });
    if (entry.status)
      await db
        .update(tasks)
        .set({ status: entry.status })
        .where(eq(tasks.id, task.id));
    if (task.activityId)
      await db.insert(activityHistories).values({
        activityId: task.activityId,
        kind: '추진',
        title: `업무 ‘${task.title}’ ${entry.kind}`,
        body: entry.text,
        at,
        taskId: task.id,
        createdById: viewer.id,
      });
  }

  private mapError(error: unknown) {
    return mapPgError(
      error,
      PG_FOREIGN_KEY_VIOLATION,
      new BadRequestException('Linked activity or department not found'),
    );
  }

  /** A task is linked only to an activity that is not finished yet. */
  private async checkActivity(tx: Tx, activityId: number): Promise<void> {
    const [activity] = await tx
      .select({ status: activities.status })
      .from(activities)
      .where(eq(activities.id, activityId))
      .limit(1);
    if (!activity)
      throw new BadRequestException('Linked activity or department not found');
    if (activity.status === '완료')
      throw new BadRequestException('A finished activity takes no new tasks');
  }

  private notifyAssignee(
    tx: Tx,
    viewer: Viewer,
    task: { id: number; title: string; assigneeId: string },
  ): Promise<void> {
    return notify(tx, {
      type: '업무 담당자 지정',
      to: [task.assigneeId],
      actorId: viewer.id,
      summary: `‘${task.title}’ 업무의 담당자로 지정되었어요.`,
      target: { type: 'task', id: task.id },
    });
  }

  /** TSK-C1. The 업무 채팅방 is created with it, without participants. */
  async create(viewer: Viewer, dto: CreateTaskDto): Promise<TaskDetail> {
    const today = todayInSeoul();
    const startAt = dto.startAt ?? today;
    const dueAt = dto.dueAt ?? addDays(today, 7);
    if (dueAt < startAt)
      throw new BadRequestException('마감일 must not be before 시작일');
    const id = await this.db
      .transaction(async (tx) => {
        const assigneeId = dto.assigneeId ?? viewer.id;
        const reviewerId = dto.reviewerId ?? viewer.id;
        const assignee = displayName(
          await loadCouncilMember(tx, assigneeId, viewer),
        );
        await loadCouncilMember(tx, reviewerId, viewer);
        if (dto.activityId) await this.checkActivity(tx, dto.activityId);
        const [created] = await tx
          .insert(tasks)
          .values({
            title: dto.title,
            description: dto.description,
            tag: dto.tag ?? null,
            activityId: dto.activityId ?? null,
            assignerId: viewer.id,
            departmentId:
              dto.departmentId === undefined
                ? await departmentIdOf(tx, viewer.id)
                : dto.departmentId,
            assigneeId,
            reviewerId,
            startAt,
            dueAt,
            status: dto.status,
          })
          .returning();
        await tx.insert(chatRooms).values({ taskId: created.id });
        const assigner = displayName(viewer);
        await this.log(tx, viewer, created, {
          kind: '배정',
          text:
            assigneeId === viewer.id
              ? `${withIGa(assigner)} 업무를 만들었어요.`
              : `${withIGa(assigner)} ${assignee}에게 업무를 배정했어요.`,
          status: dto.status,
        });
        await this.notifyAssignee(tx, viewer, {
          id: created.id,
          title: dto.title,
          assigneeId,
        });
        return created.id;
      })
      .catch((error: unknown) => {
        throw this.mapError(error);
      });
    return this.get(viewer, id);
  }

  /** TSK-C2. 검토 요청 and 완료 are reached only through the review (TSK-U2). */
  async addLog(
    viewer: Viewer,
    id: number,
    dto: TaskLogDto,
  ): Promise<TaskDetail> {
    await this.db.transaction(async (tx) => {
      const task = await this.lockRow(id, tx);
      const status = dto.status === task.status ? undefined : dto.status;
      if (status) {
        if (!isInProgress(status))
          throw new BadRequestException(
            '검토 요청 and 완료 need the completion review',
          );
        if (!isInProgress(task.status))
          throw new ConflictException('The task is under review or finished');
        if (!canChangeProgress(viewer, task))
          throw new ForbiddenException(
            'Only the 담당자 and the 배정자 can change the status',
          );
      }
      await this.log(tx, viewer, task, {
        kind: status ? '진행 중' : '수정',
        text: dto.text,
        status,
      });
    });
    return this.get(viewer, id);
  }

  /** TSK-U2, step 1 */
  async requestReview(
    viewer: Viewer,
    id: number,
    dto: ReviewRequestDto,
  ): Promise<TaskDetail> {
    await this.db.transaction(async (tx) => {
      const task = await this.lockRow(id, tx);
      if (!canRequestReview(viewer, task))
        throw new ForbiddenException('Only the 담당자 can request a review');
      if (!isInProgress(task.status))
        throw new ConflictException('The task is under review or finished');
      await this.attach(tx, viewer, id, dto.fileIds);
      await this.log(tx, viewer, task, {
        kind: '검토 요청',
        text: dto.summary,
        status: '검토 요청',
      });
      await notify(tx, {
        type: '업무 검토 요청',
        to: task.reviewerId ? [task.reviewerId] : [],
        actorId: viewer.id,
        summary: `‘${task.title}’ 업무의 검토를 요청받았어요.`,
        target: { type: 'task', id },
      });
    });
    return this.get(viewer, id);
  }

  /** TSK-U2, step 2 */
  async review(
    viewer: Viewer,
    id: number,
    dto: ReviewDto,
  ): Promise<TaskDetail> {
    await this.db.transaction(async (tx) => {
      const task = await this.lockRow(id, tx);
      if (!canReview(viewer, task))
        throw new ForbiddenException('Only the 검토자 can review the task');
      if (!canDecide(task.status, dto.decision))
        throw new ConflictException('No review was requested for this task');
      const done = dto.decision === '완료';
      await this.log(tx, viewer, task, {
        kind: dto.decision,
        text:
          dto.decision === '완료'
            ? `${withIGa(displayName(viewer))} 완료를 확인했어요.`
            : dto.reason,
        status: done ? '완료' : '진행 중',
      });
      await notify(tx, {
        type: '업무 검토 결과',
        to: task.assigneeId ? [task.assigneeId] : [],
        actorId: viewer.id,
        summary: done
          ? `‘${task.title}’ 업무가 완료되었어요.`
          : `‘${task.title}’ 업무에 보완 요청이 왔어요.`,
        target: { type: 'task', id },
      });
    });
    return this.get(viewer, id);
  }

  private async attach(
    tx: Tx,
    viewer: Viewer,
    taskId: number,
    fileIds: string[],
  ): Promise<void> {
    if (fileIds.length === 0) return;
    await checkOwnFiles(tx, viewer, fileIds);
    await tx
      .insert(taskFiles)
      .values([...new Set(fileIds)].map((fileId) => ({ taskId, fileId })))
      .onConflictDoNothing();
  }

  private async checkParticipant(viewer: Viewer, id: number): Promise<void> {
    await this.findRow(id);
    if (!(await this.participates(viewer, id)))
      throw new ForbiddenException('Only task participants can use its files');
  }

  async addFiles(
    viewer: Viewer,
    id: number,
    fileIds: string[],
  ): Promise<TaskDetail> {
    await this.checkParticipant(viewer, id);
    await this.db.transaction((tx) => this.attach(tx, viewer, id, fileIds));
    return this.get(viewer, id);
  }

  async removeFile(viewer: Viewer, id: number, fileId: string): Promise<void> {
    await this.checkParticipant(viewer, id);
    const removed = await this.db
      .delete(taskFiles)
      .where(and(eq(taskFiles.taskId, id), eq(taskFiles.fileId, fileId)))
      .returning({ fileId: taskFiles.fileId });
    if (removed.length === 0) throw new NotFoundException('File not found');
  }

  /** TSK-U1. Every change is written to the 진행 기록 as a 수정 entry. */
  async update(
    viewer: Viewer,
    id: number,
    dto: UpdateTaskDto,
  ): Promise<TaskDetail> {
    await this.db
      .transaction(async (tx) => {
        const task = await this.lockRow(id, tx);
        const startAt = dto.startAt ?? task.startAt;
        const dueAt = dto.dueAt ?? task.dueAt;
        if (dueAt < startAt)
          throw new BadRequestException('마감일 must not be before 시작일');
        const changes: string[] = [];
        if (dto.title !== undefined && dto.title !== task.title)
          changes.push('제목을');
        if (
          dto.description !== undefined &&
          dto.description !== task.description
        )
          changes.push('설명을');
        if (dto.tag !== undefined && dto.tag !== task.tag)
          changes.push('태그를');
        if (
          dto.activityId !== undefined &&
          dto.activityId !== task.activityId
        ) {
          if (dto.activityId) await this.checkActivity(tx, dto.activityId);
          changes.push('연결된 활동을');
        }
        if (
          dto.departmentId !== undefined &&
          dto.departmentId !== task.departmentId
        )
          changes.push('담당 부서를');
        if (dto.assigneeId && dto.assigneeId !== task.assigneeId)
          changes.push(
            await this.personChange(
              tx,
              viewer,
              '담당자를',
              task.assigneeId,
              dto.assigneeId,
            ),
          );
        if (dto.reviewerId && dto.reviewerId !== task.reviewerId)
          changes.push(
            await this.personChange(
              tx,
              viewer,
              '검토자를',
              task.reviewerId,
              dto.reviewerId,
            ),
          );
        if (startAt !== task.startAt)
          changes.push(`시작일을 ${task.startAt}에서 ${withRo(startAt)}`);
        if (dueAt !== task.dueAt)
          changes.push(`마감일을 ${task.dueAt}에서 ${withRo(dueAt)}`);
        if (changes.length === 0) return;
        await tx.update(tasks).set(dto).where(eq(tasks.id, id));
        await this.log(
          tx,
          viewer,
          { ...task, ...dto },
          {
            kind: '수정',
            text: `${withIGa(displayName(viewer))} ${changes.join(', ')} 바꿨어요.`,
          },
        );
        if (dto.assigneeId && dto.assigneeId !== task.assigneeId)
          await this.notifyAssignee(tx, viewer, {
            id,
            title: dto.title ?? task.title,
            assigneeId: dto.assigneeId,
          });
      })
      .catch((error: unknown) => {
        throw this.mapError(error);
      });
    return this.get(viewer, id);
  }

  /** 예: 담당자를 정민준에서 안지호로 */
  private async personChange(
    tx: Tx,
    viewer: Viewer,
    label: string,
    beforeId: string | null,
    afterId: string,
  ): Promise<string> {
    const after = displayName(await loadCouncilMember(tx, afterId, viewer));
    const before = beforeId
      ? (await loadPeople(tx, [beforeId])).get(beforeId)?.name
      : null;
    return before ? `${label} ${before}에서 ${withRo(after)}` : label;
  }

  /** TSK-D1. The 업무 채팅방 goes with the task; records already in the 추진 이력 stay. */
  async remove(id: number): Promise<void> {
    const deleted = await this.db
      .delete(tasks)
      .where(eq(tasks.id, id))
      .returning({ id: tasks.id });
    if (deleted.length === 0) throw new NotFoundException('Task not found');
  }
}
