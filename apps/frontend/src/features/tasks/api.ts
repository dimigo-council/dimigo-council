import { api, listAll, notFoundAs } from '../../lib/api.ts';
import type { Session } from '../../app/session.ts';
import { dayDiff } from '../../lib/date.ts';
import {
  numberOf,
  type DepartmentRef,
  type PersonRef,
} from '../../lib/types.ts';
import type { AttachedFile } from '../activities/api.ts';

/** 업무 API (백엔드 /tasks, 학생회만, 기능 명세서 5.4) */

export const taskStatuses = ['예정됨', '진행 중', '검토 요청', '완료'] as const;
export type TaskStatus = (typeof taskStatuses)[number];
/** 검토를 거치지 않고 바꿀 수 있는 상태 */
export const openStatuses = ['예정됨', '진행 중'] as const;
export type OpenStatus = (typeof openStatuses)[number];

export interface Task {
  id: number;
  title: string;
  tag: string | null;
  activity: { id: number; title: string } | null;
  assigner: PersonRef | null;
  department: DepartmentRef | null;
  assignee: PersonRef | null;
  reviewer: PersonRef | null;
  /** YYYY-MM-DD */
  startAt: string;
  dueAt: string;
  status: TaskStatus;
}

export interface TaskDetail extends Task {
  description: string;
  /** 오래된 순 */
  logs: {
    id: number;
    at: string;
    kind: string;
    text: string;
    status: TaskStatus | null;
    createdBy: PersonRef | null;
  }[];
  chatRoomId: number | null;
  /** 업무 참여자가 아니면 null */
  attachments: AttachedFile[] | null;
  activityTasks: { id: number; title: string; status: TaskStatus }[];
  activitySurveys: { id: number; title: string }[];
}

export interface TaskInput {
  title: string;
  description: string;
  tag: string | null;
  activityId: number | null;
  departmentId: number | null;
  assigneeId: string;
  reviewerId: string;
  startAt: string;
  dueAt: string;
}

/** 마감일이 가까운 순 */
export const listTasks = (
  query: { activityId?: number; mine?: boolean; open?: boolean } = {},
) => listAll<Task>('/tasks', query);

export const getTask = (id: string | number) =>
  api<TaskDetail>(`/tasks/${id}`).catch(notFoundAs('업무를 찾을 수 없어요.'));

export const createTask = (body: TaskInput & { status: OpenStatus }) =>
  api<TaskDetail>('/tasks', { method: 'POST', body });

export const updateTask = (id: number, body: Partial<TaskInput>) =>
  api<TaskDetail>(`/tasks/${id}`, { method: 'PATCH', body });

export const deleteTask = (id: number) =>
  api<void>(`/tasks/${id}`, { method: 'DELETE' });

export const addTaskLog = (
  id: number,
  body: { text: string; status?: OpenStatus },
) => api<TaskDetail>(`/tasks/${id}/logs`, { method: 'POST', body });

export const requestReview = (
  id: number,
  body: { summary: string; fileIds: string[] },
) => api<TaskDetail>(`/tasks/${id}/review-request`, { method: 'POST', body });

export const reviewTask = (
  id: number,
  body: { decision: '완료' } | { decision: '보완 요청'; reason: string },
) => api<TaskDetail>(`/tasks/${id}/review`, { method: 'POST', body });

export const addTaskFiles = (id: number, fileIds: string[]) =>
  api<TaskDetail>(`/tasks/${id}/files`, { method: 'POST', body: { fileIds } });

export const removeTaskFile = (id: number, fileId: string) =>
  api<void>(`/tasks/${id}/files/${fileId}`, { method: 'DELETE' });

/* ---------- 표시와 권한 ---------- */

/** 마감이 오늘이거나 지났다. 완료한 업무는 아니다. */
export const isDue = (task: Task) =>
  task.status !== '완료' && dayDiff(Date.now(), task.dueAt) <= 0;

/** 활동에 연결됐으면 활동 번호, 아니면 태그 */
export const tagOf = (task: Task) =>
  task.activity ? `활동 ${numberOf(task.activity.id)}` : task.tag;

/** 상태 표(5.4)에서 이 사람이 할 수 있는 일. 서비스 관리자는 모두 할 수 있다. */
export function taskRights(
  task: Task,
  { id, isAdmin }: Pick<Session, 'id' | 'isAdmin'>,
) {
  const open = task.status === '예정됨' || task.status === '진행 중';
  const is = (person: PersonRef | null) => isAdmin || person?.id === id;
  return {
    changeStatus: open && (is(task.assignee) || is(task.assigner)),
    requestReview: open && is(task.assignee),
    complete: task.status === '검토 요청' && is(task.reviewer),
    sendBack: !open && is(task.reviewer),
  };
}
