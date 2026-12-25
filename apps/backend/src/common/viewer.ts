import { z } from 'zod';
import type { AuthUser } from '#/auth/auth-user';
import { Permission } from '#/db/schema/index';

/** The signed-in user. */
export type Viewer = Pick<
  AuthUser,
  'id' | 'name' | 'permissions' | 'grade' | 'class'
>;
type Permitted = Pick<Viewer, 'permissions'>;

/** 서비스 관리자, who passes every access rule in 기능_명세서.md. */
export function isAdmin(viewer: Permitted): boolean {
  return (viewer.permissions & Permission.isAdmin) !== 0;
}

/** May use the council's features: 학생회 or 서비스 관리자. */
export function isCouncil(viewer: Permitted): boolean {
  return isCouncilMember(viewer) || isAdmin(viewer);
}

/** May manage the user list: 목록 관리자 or 서비스 관리자. */
export function isRosterAdmin(viewer: Permitted): boolean {
  return (
    (viewer.permissions & Permission.isRosterAdmin) !== 0 || isAdmin(viewer)
  );
}

/** 학생회 구성원, who can be a 담당자, belong to a department or join a chat room. */
export function isCouncilMember(user: Permitted): boolean {
  return (user.permissions & Permission.isStudentCouncil) !== 0;
}

/**
 * 화면 모드 (HED-06). The mode only narrows what a list shows; access is always
 * checked with the viewer's real permissions.
 */
export const viewMode = z.enum(['visitor', 'council']);
export type ViewMode = z.infer<typeof viewMode>;

/** The viewer a list is built for: in 방문자 mode, one without permissions. */
export function inMode(viewer: Viewer, mode: ViewMode | undefined): Viewer {
  return mode === 'visitor' ? { ...viewer, permissions: 0 } : viewer;
}
