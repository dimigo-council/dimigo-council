import { isAdmin, isCouncil, type Viewer } from '#/common/viewer';
import type { InquiryScope, InquiryStatus } from '#/db/schema/index';

type ViewerRef = Pick<Viewer, 'id' | 'permissions'>;

/**
 * 공개된 질의 (5.6 공개 범위와 익명): 전체 공개 inquiries once the council has
 * answered them. 접수 and 반려 ones stay between the author and the council.
 */
export function isDisclosed(inquiry: {
  scope: InquiryScope;
  status: InquiryStatus;
}): boolean {
  return (
    inquiry.scope === '전체 공개' &&
    (inquiry.status === '답변 완료' || inquiry.status === '처리 완료')
  );
}

/** The author and the council see an inquiry in every state, with its answer and 반려 사유. */
export function canViewInquiry(
  viewer: ViewerRef,
  inquiry: { scope: InquiryScope; status: InquiryStatus; authorId: string },
): boolean {
  return (
    isDisclosed(inquiry) || isCouncil(viewer) || inquiry.authorId === viewer.id
  );
}

/**
 * Anonymous inquiries never show the author's name, grade or class to other
 * users or the council. Only the author and the 서비스 관리자 see them.
 */
export function canSeeAuthor(
  viewer: ViewerRef,
  inquiry: { anonymous: boolean; authorId: string },
): boolean {
  return (
    !inquiry.anonymous || inquiry.authorId === viewer.id || isAdmin(viewer)
  );
}

/**
 * 5.6 상태: 접수 → 답변 완료 → 처리 완료, or 반려 with a reason from 접수 or
 * 답변 완료. 접수 → 처리 완료 is allowed when the answer is sent with it (a
 * question answered and closed at once). 답변 완료 → 답변 완료 rewrites the
 * answer. 처리 완료 and 반려 are final.
 */
const transitions: Record<InquiryStatus, readonly InquiryStatus[]> = {
  접수: ['답변 완료', '처리 완료', '반려'],
  '답변 완료': ['답변 완료', '처리 완료', '반려'],
  '처리 완료': [],
  반려: [],
};

export function canTransitionInquiry(
  from: InquiryStatus,
  to: InquiryStatus,
): boolean {
  return transitions[from].includes(to);
}
