import { isAdmin, type Viewer } from '#/common/viewer';
import type { TaskStatus } from '#/db/schema/index';

type ViewerRef = Pick<Viewer, 'id' | 'permissions'>;
interface TaskPeople {
  assignerId: string | null;
  assigneeId: string | null;
  reviewerId: string | null;
}

/** 예정됨 and 진행 중 are set by the 담당자 and the 배정자 (5.4 상태). */
export function canChangeProgress(viewer: ViewerRef, task: TaskPeople) {
  return (
    isAdmin(viewer) ||
    task.assigneeId === viewer.id ||
    task.assignerId === viewer.id
  );
}

/** TSK-U2: the 담당자 asks for the review. */
export function canRequestReview(viewer: ViewerRef, task: TaskPeople) {
  return isAdmin(viewer) || task.assigneeId === viewer.id;
}

/** TSK-U2: the 검토자 decides. */
export function canReview(viewer: ViewerRef, task: TaskPeople) {
  return isAdmin(viewer) || task.reviewerId === viewer.id;
}

/** While a review is pending or done, only the review moves the task. */
export function isInProgress(status: TaskStatus): boolean {
  return status === '예정됨' || status === '진행 중';
}

export type ReviewDecision = '완료' | '보완 요청';

/** 완료 needs a pending review. 보완 요청 also reopens a finished task. */
export function canDecide(status: TaskStatus, decision: ReviewDecision) {
  return (
    status === '검토 요청' || (decision === '보완 요청' && status === '완료')
  );
}
