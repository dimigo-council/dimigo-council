import { z } from 'zod';
import { queryRowId, rowId } from '#/common/ids';
import { paginationQuerySchema, queryBoolean } from '#/common/pagination';
import { taskStatuses } from '#/db/schema/index';

const title = z.string().trim().min(1).max(60);
const description = z.string().trim().max(5000);
const tag = z.string().trim().min(1).max(20);

export const taskListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(taskStatuses).optional(),
  activityId: queryRowId.optional(),
  departmentId: queryRowId.optional(),
  /** HOM-07 나의 업무: tasks assigned to the viewer. */
  mine: queryBoolean.optional(),
  /** true: leave out 완료 tasks (HOM-07), false: only 완료 tasks. */
  open: queryBoolean.optional(),
});
export type TaskListQuery = z.infer<typeof taskListQuerySchema>;

export const createTaskDtoSchema = z.object({
  title,
  description: description.default(''),
  tag: tag.nullable().optional(),
  activityId: rowId.nullable().optional(),
  /** Defaults to the assigner's department; null for none. */
  departmentId: rowId.nullable().optional(),
  /** 담당자. Defaults to the assigner. */
  assigneeId: z.uuid().optional(),
  /** 검토자. Defaults to the assigner. */
  reviewerId: z.uuid().optional(),
  /** Defaults to today in Seoul (TSK-C1). */
  startAt: z.iso.date().optional(),
  /** Defaults to seven days from today. */
  dueAt: z.iso.date().optional(),
  status: z.enum(['예정됨', '진행 중']).default('예정됨'),
});
export type CreateTaskDto = z.infer<typeof createTaskDtoSchema>;

export const updateTaskDtoSchema = z
  .object({
    title,
    description,
    tag: tag.nullable(),
    activityId: rowId.nullable(),
    departmentId: rowId.nullable(),
    assigneeId: z.uuid(),
    reviewerId: z.uuid(),
    startAt: z.iso.date(),
    dueAt: z.iso.date(),
  })
  .partial();
export type UpdateTaskDto = z.infer<typeof updateTaskDtoSchema>;

export const taskLogDtoSchema = z.object({
  text: z.string().trim().min(1).max(200),
  /**
   * 상태를 바꾼 기록이면 바뀐 뒤 상태. Only 예정됨 and 진행 중 can be set here; the
   * task's current status is also accepted and changes nothing.
   */
  status: z.enum(taskStatuses).optional(),
});
export type TaskLogDto = z.infer<typeof taskLogDtoSchema>;

const fileIds = z.array(z.uuid()).max(20);

/** TSK-U2 검토 요청: the 결과 요약 and 근거 자료. */
export const reviewRequestDtoSchema = z.object({
  summary: z.string().trim().min(1).max(1000),
  fileIds: fileIds.default([]),
});
export type ReviewRequestDto = z.infer<typeof reviewRequestDtoSchema>;

/** TSK-U2: 보완 요청 needs a reason. */
export const reviewDtoSchema = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('완료') }),
  z.object({
    decision: z.literal('보완 요청'),
    reason: z.string().trim().min(1).max(1000),
  }),
]);
export type ReviewDto = z.infer<typeof reviewDtoSchema>;

export const taskFilesDtoSchema = z.object({ fileIds: fileIds.min(1) });
export type TaskFilesDto = z.infer<typeof taskFilesDtoSchema>;
