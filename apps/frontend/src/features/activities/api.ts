import { api, listAll, notFoundAs } from '../../lib/api.ts';
import type { DepartmentRef, PersonRef } from '../../lib/types.ts';
import type { InquiryStatus } from '../inquiries/api.ts';

/**
 * 활동 API (백엔드 /activities, 기능 명세서 5.3). 공개 범위는 서버가 거른다:
 * 볼 수 없는 활동은 목록에 없고, 상세는 404다.
 */

export const activityStatuses = ['검토 중', '추진 중', '완료', '보류'] as const;
export type ActivityStatus = (typeof activityStatuses)[number];

export const activityScopes = ['전체 공개', '학생회'] as const;
export type ActivityScope = (typeof activityScopes)[number];

export const historyKinds = ['질의', '회의', '협의', '추진', '보고'] as const;
export type HistoryKind = (typeof historyKinds)[number];

export interface Activity {
  id: number;
  title: string;
  description: string;
  status: ActivityStatus;
  scope: ActivityScope;
  department: DepartmentRef | null;
  /** 랜딩에는 오지 않는다 */
  owner: PersonRef | null;
  registeredAt: string;
  /** 볼 수 있는 연결된 질의·설문 */
  inquiryIds: number[];
  surveyIds: number[];
}

export interface ActivityPlan {
  author: string;
  writtenAt: string;
  period: string;
  steps: { title: string; body: string }[];
  cooperation: string;
  staff: { role: string; name: string }[];
  cost: string;
  concerns: string;
}

export interface ActivityHistory {
  id: number;
  kind: HistoryKind;
  /** 없으면 예정된 이력 */
  at: string | null;
  title: string;
  body: string | null;
  link: { label: string; url: string } | null;
}

export interface ActivityDetail extends Activity {
  plan: ActivityPlan | null;
  history: ActivityHistory[];
  inquiries: { id: number; title: string; status: InquiryStatus }[];
  surveys: { id: number; title: string; closesAt: string | null }[];
  canChangeScope: boolean;
}

/** 연결된 업무의 채팅방과 자료 (AGD-R4). 자료는 담당자와 담당 부서에게만 온다. */
export interface InternalContext {
  tasks: {
    id: number;
    title: string;
    chatRoomId: number;
    attachments: AttachedFile[] | null;
  }[];
}

/** 업무와 채팅에 올린 파일 */
export interface AttachedFile {
  id: string;
  name: string;
  mimeType: string;
  size: number;
}

/** 방문자 모드에서는 학생회 권한이 있어도 전체 공개 활동만 온다. */
export const listActivities = (
  query: { mode?: 'visitor'; hideOnHold?: boolean } = {},
) => listAll<Activity>('/activities', query);

/** 랜딩 (LND-02): 로그인하지 않아도 볼 수 있다. */
export async function listLandingActivities() {
  const page = await api<{ items: Activity[] }>('/activities/landing', {
    query: { pageSize: 100 },
    auth: false,
  });
  return page.items;
}

export const getActivity = (id: string | number) =>
  api<ActivityDetail>(`/activities/${id}`).catch(
    notFoundAs('활동을 찾을 수 없어요.'),
  );

export const getInternalContext = (id: string | number) =>
  api<InternalContext>(`/activities/${id}/internal`);

export interface NewActivity {
  title: string;
  description: string;
  scope: ActivityScope;
  departmentId: number | null;
  ownerId: string;
  firstRecord: string;
  inquiryIds: number[];
}

export const createActivity = (body: NewActivity) =>
  api<ActivityDetail>('/activities', { method: 'POST', body });

export const updateActivity = (
  id: number,
  body: Partial<
    Pick<Activity, 'title' | 'description' | 'status' | 'scope'> & {
      departmentId: number | null;
      ownerId: string;
      plan: ActivityPlan | null;
    }
  >,
) => api<ActivityDetail>(`/activities/${id}`, { method: 'PATCH', body });

export const deleteActivity = (id: number) =>
  api<void>(`/activities/${id}`, { method: 'DELETE' });

export const setActivityScope = (id: number, scope: ActivityScope) =>
  api<ActivityDetail>(`/activities/${id}/scope`, {
    method: 'PATCH',
    body: { scope },
  });

export const addHistory = (
  id: number,
  body: {
    kind: HistoryKind;
    title: string;
    body?: string;
    at: string | null;
    link?: { label: string; url: string };
  },
) =>
  api<ActivityHistory>(`/activities/${id}/history`, { method: 'POST', body });

export const deleteHistory = (id: number, historyId: number) =>
  api<void>(`/activities/${id}/history/${historyId}`, { method: 'DELETE' });

/* 임시 저장 (AGD-C2): 한 사람당 하나. 등록하면 서버가 지운다. */

export async function getActivityDraft(): Promise<Partial<NewActivity> | null> {
  const draft = await api<{ data: Partial<NewActivity> } | null | undefined>(
    '/activities/draft',
  );
  return draft?.data ?? null;
}

export const saveActivityDraft = (body: NewActivity) =>
  api('/activities/draft', { method: 'PUT', body });
