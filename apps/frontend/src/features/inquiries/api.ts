import { api, listAll, notFoundAs } from '../../lib/api.ts';
import type { DepartmentRef } from '../../lib/types.ts';

/**
 * 질문과 건의 API (백엔드 /inquiries, 기능 명세서 5.6).
 * 익명 작성자와 공개되지 않은 질의는 서버가 가린다.
 */

export const inquiryStatuses = [
  '접수',
  '답변 완료',
  '처리 완료',
  '반려',
] as const;
export type InquiryStatus = (typeof inquiryStatuses)[number];

export const inquiryScopes = ['학생회만', '전체 공개'] as const;
export type InquiryScope = (typeof inquiryScopes)[number];

export interface Inquiry {
  id: number;
  title: string;
  body: string;
  scope: InquiryScope;
  anonymous: boolean;
  /** 익명이면 작성자 본인에게만 온다 */
  author: string | null;
  authorClass: string | null;
  status: InquiryStatus;
  department: DepartmentRef | null;
  answer: { department: DepartmentRef | null; body: string; at: string } | null;
  rejectReason: string | null;
  statusDates: Partial<Record<InquiryStatus, string>>;
  submittedAt: string;
  likes: number;
  liked: boolean;
  mine: boolean;
  activity: { id: number; title: string } | null;
}

/** 공개된 질의: 전체 공개이고 학생회가 답변했다. 공감도 이때만 할 수 있다. */
export const isDisclosed = ({ scope, status }: Inquiry) =>
  scope === '전체 공개' && (status === '답변 완료' || status === '처리 완료');

/** 처리 완료와 반려는 되돌릴 수 없다. */
export const isFinal = ({ status }: Inquiry) =>
  status === '처리 완료' || status === '반려';

/** 최근에 제출한 순 */
export const listInquiries = (
  query: { mode?: 'visitor'; mine?: boolean } = {},
) => listAll<Inquiry>('/inquiries', query);

export const getInquiry = (id: number) =>
  api<Inquiry>(`/inquiries/${id}`).catch(notFoundAs('질의를 찾을 수 없어요.'));

export const createInquiry = (body: {
  title: string;
  body: string;
  scope: InquiryScope;
  anonymous: boolean;
}) => api<Inquiry>('/inquiries', { method: 'POST', body });

export const setInquiryScope = (
  id: number,
  body: { scope: InquiryScope; anonymous: boolean },
) => api<Inquiry>(`/inquiries/${id}/scope`, { method: 'PATCH', body });

export const toggleLike = (id: number) =>
  api(`/inquiries/${id}/like`, { method: 'POST' });

export const setInquiryDepartment = (id: number, departmentId: number | null) =>
  api<Inquiry>(`/inquiries/${id}/department`, {
    method: 'PATCH',
    body: { departmentId },
  });

/** body는 답변이고, 반려일 때는 사유다. */
export const answerInquiry = (
  id: number,
  body: {
    status: Exclude<InquiryStatus, '접수'>;
    body?: string;
    departmentId?: number;
  },
) => api<Inquiry>(`/inquiries/${id}/answer`, { method: 'POST', body });

export const linkActivity = (id: number, activityId: number) =>
  api<Inquiry>(`/inquiries/${id}/activity`, {
    method: 'PUT',
    body: { activityId },
  });

export const unlinkActivity = (id: number) =>
  api<Inquiry>(`/inquiries/${id}/activity`, { method: 'DELETE' });
