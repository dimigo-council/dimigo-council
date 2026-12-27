import { api, listAll, type Page } from '../../lib/api.ts';
import type { DepartmentRef, PersonRef } from '../../lib/types.ts';

/** 구성원·부서 API (백엔드 /members, /departments, /admin). 기능 명세서 5.12 */

/** head는 부서장 */
export type DepartmentRole = 'member' | 'head';

/** 학생회 구성원 (ORG-R2) */
export interface CouncilMember extends PersonRef {
  pictureUrl: string | null;
  department: DepartmentRef | null;
  role: DepartmentRole | null;
  position: string | null;
}

/** 유저 목록의 유저 (ORG-R1). 학생회가 아닌 사람도 있다. */
export interface Member extends CouncilMember {
  email: string;
  grade: number | null;
  class: number | null;
  isAdmin: boolean;
  isRosterAdmin: boolean;
  isStudentCouncil: boolean;
}

interface MemberSnapshot {
  isStudentCouncil: boolean;
  department: string | null;
  role: DepartmentRole | null;
  position: string | null;
}

/** 변경 이력 (ORG-R3) */
export interface MemberChange {
  id: number;
  user: PersonRef;
  actor: PersonRef | null;
  before: MemberSnapshot;
  after: MemberSnapshot;
  at: string;
}

export const listMembers = () => listAll<CouncilMember>('/members');
export const listDepartments = () => api<DepartmentRef[]>('/departments');

/** 화면에 보일 직책. 따로 정하지 않았으면 부서장은 부장, 나머지는 부원이다. */
export function positionOf({
  position,
  role,
  department,
}: Pick<CouncilMember, 'position' | 'role' | 'department'>) {
  return position ?? (role === 'head' ? '부장' : department ? '부원' : '');
}

/** 이름 아래 소속: 생활스포츠부 · 부장 */
export const affiliationOf = (member: CouncilMember) =>
  [member.department?.name, positionOf(member)].filter(Boolean).join(' · ') ||
  '부서 없음';

/* ---------- 목록 관리자 ---------- */

export function listUsers(query: {
  council?: boolean;
  search?: string;
  page: number;
  pageSize: number;
}) {
  return api<Page<Member>>('/admin/users', { query });
}

export const listCouncilUsers = () =>
  listAll<Member>('/admin/users', { council: true });

export function listChanges(page: number, pageSize: number) {
  return api<Page<MemberChange>>('/admin/member-changes', {
    query: { page, pageSize },
  });
}

export const setCouncil = (userId: string, isStudentCouncil: boolean) =>
  api<Member>(`/members/${userId}/council`, {
    method: 'PUT',
    body: { isStudentCouncil },
  });

export const assignDepartment = (
  userId: string,
  body: { departmentId: number; role: DepartmentRole; position: string | null },
) => api<Member>(`/members/${userId}/department`, { method: 'PUT', body });

export const removeFromDepartment = (userId: string) =>
  api<Member>(`/members/${userId}/department`, { method: 'DELETE' });

export const createDepartment = (name: string) =>
  api<DepartmentRef>('/departments', { method: 'POST', body: { name } });

export const renameDepartment = (id: number, name: string) =>
  api<DepartmentRef>(`/departments/${id}`, { method: 'PATCH', body: { name } });

export const deleteDepartment = (id: number) =>
  api<void>(`/departments/${id}`, { method: 'DELETE' });
