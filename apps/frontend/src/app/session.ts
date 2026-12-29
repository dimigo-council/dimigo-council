import { useSyncExternalStore } from 'react';
import { redirect } from 'react-router';
import { savedMode, saveMode } from './mode.ts';
import { nextOf, withNext } from './next.ts';
import {
  api,
  getAccessToken,
  onAccessTokenChange,
  refreshAccessToken,
  setAccessToken,
  type Page,
  type TokenResponse,
} from '../lib/api.ts';

/** 권한 비트 (백엔드 users.permissions). 서비스 관리자는 다른 모든 권한을 포함한다. */
const Permission = { admin: 1, schoolLeadership: 2, council: 4, roster: 8 };
const hasPermission = (user: AuthUser, bit: number) =>
  (user.permissions & (bit | Permission.admin)) !== 0;

/** 액세스 토큰에 담긴 사용자 */
export interface AuthUser {
  id: string;
  email: string;
  permissions: number;
  name: string | null;
  pictureUrl: string | null;
  grade: number | null;
  class: number | null;
  gender: string | null;
  onboardingCompletedAt: string | null;
  createdAt: string;
}

/** 로그인한 사용자. 화면은 이 모양만 쓴다. */
export interface Session {
  id: string;
  email: string;
  name: string;
  grade: number | null;
  classNumber: number | null;
  pictureUrl: string | null;
  /** 방문자 모드에서 이름 아래에 보이는 소속 (예: 2학년 5반) */
  affiliation: string;
  /** 회원가입 정보 입력을 마쳤는지 */
  onboarded: boolean;
  /** 학생회 모드를 쓸 수 있다 */
  isCouncil: boolean;
  /** 유저 목록 관리에 들어갈 수 있다 */
  isRosterAdmin: boolean;
  /** 서비스 관리자. 담당자·작성자만 할 수 있는 일도 모두 할 수 있다. */
  isAdmin: boolean;
  /** 학생회 모드에서 이름 아래에 보이는 직책 (예: IT부 부장) */
  councilRole?: string;
  /** 학생회 소속 부서 */
  departmentId?: number;
}

function decodeToken(token: string): AuthUser | null {
  try {
    const payload = token.split('.')[1];
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(json, (char) => char.charCodeAt(0));
    const data: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (data && typeof data === 'object' && 'user' in data) {
      return data.user as AuthUser;
    }
  } catch {
    // 토큰을 읽지 못하면 로그인하지 않은 것으로 본다.
  }
  return null;
}

function affiliationOf(user: AuthUser) {
  if (user.grade == null) return user.email;
  return user.class == null
    ? `${user.grade}학년`
    : `${user.grade}학년 ${user.class}반`;
}

function sessionOf(user: AuthUser, previous: Session | null): Session {
  const isCouncil = hasPermission(user, Permission.council);
  const same = previous?.id === user.id;
  return {
    id: user.id,
    email: user.email,
    name: user.name ?? user.email.split('@')[0],
    grade: user.grade,
    classNumber: user.class,
    pictureUrl: user.pictureUrl,
    affiliation: affiliationOf(user),
    onboarded: Boolean(user.onboardingCompletedAt),
    isCouncil,
    isRosterAdmin: hasPermission(user, Permission.roster),
    isAdmin: hasPermission(user, Permission.admin),
    ...(isCouncil && {
      councilRole: (same && previous.councilRole) || '학생회',
      ...(same && { departmentId: previous.departmentId }),
    }),
  };
}

let current: Session | null = null;
const listeners = new Set<() => void>();
const endListeners = new Set<() => void>();

function publish(next: Session | null) {
  const ended = current !== null && next === null;
  current = next;
  for (const listener of listeners) listener();
  if (ended) for (const listener of endListeners) listener();
}

onAccessTokenChange((token) => {
  const user = token ? decodeToken(token) : null;
  publish(user ? sessionOf(user, current) : null);
});

interface MemberRow {
  id: string;
  department: { id: number; name: string } | null;
  role: 'member' | 'head' | null;
  position: string | null;
}

/** 학생회 임원이면 소속 부서와 직책을 구성원 목록에서 찾아 붙인다. */
async function loadCouncilProfile() {
  const session = current;
  if (!session?.isCouncil || !session.onboarded) return;
  try {
    for (let page = 1; ; page += 1) {
      const result = await api<Page<MemberRow>>('/members', {
        query: { page, pageSize: 100 },
      });
      const me = result.items.find((member) => member.id === session.id);
      if (me) {
        const position =
          me.position ??
          (me.role === 'head' ? '부장' : me.department && '부원');
        if (current?.id === session.id) {
          publish({
            ...current,
            departmentId: me.department?.id,
            councilRole:
              [me.department?.name, position].filter(Boolean).join(' ') ||
              '학생회',
          });
        }
        return;
      }
      if (page * 100 >= result.total) return;
    }
  } catch {
    // 직책은 표시용이라 못 받아도 그대로 쓴다.
  }
}

/** 로그인하거나 가입해 토큰을 받은 뒤. 학생회는 학생회 모드로 시작한다. */
export async function startSession(tokens: Pick<TokenResponse, 'accessToken'>) {
  saveMode('council');
  setAccessToken(tokens.accessToken);
  await loadCouncilProfile();
  return current;
}

/** 앱을 열 때 리프레시 쿠키로 로그인 상태를 되살린다. */
export async function restoreSession() {
  const token = await refreshAccessToken();
  if (token) await loadCouncilProfile();
  return current;
}

export async function logout() {
  if (getAccessToken()) {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      // 서버 세션이 이미 없어도 화면에서는 로그아웃한다.
    }
  }
  setAccessToken(null);
}

/** 세션이 예기치 않게 끝났을 때 (리프레시 실패 등) */
export function onSessionEnd(listener: () => void) {
  endListeners.add(listener);
  return () => {
    endListeners.delete(listener);
  };
}

export function currentSession(): Session | null {
  return current;
}

/**
 * 로더처럼 컴포넌트 밖에서 쓸 때. 로그인하지 않았으면 로그인 화면으로 보낸다.
 * 로그인이 필요한 화면의 가드가 먼저 막으므로 보통은 세션이 있다.
 */
const emptySession: Session = {
  id: '',
  email: '',
  name: '',
  grade: null,
  classNumber: null,
  pictureUrl: null,
  affiliation: '',
  onboarded: false,
  isCouncil: false,
  isRosterAdmin: false,
  isAdmin: false,
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useOptionalSession(): Session | null {
  return useSyncExternalStore(subscribe, () => current);
}

/** 로그인이 필요한 화면 안에서. 로그아웃하는 순간에는 빈 세션을 돌려준다. */
export function useSession(): Session {
  return useOptionalSession() ?? emptySession;
}

/* 라우트 가드 */

type GuardArgs = { request: Request };

/** 로그인한 뒤 갈 곳: 정보 입력이 남았으면 정보 입력, 로그인 전에 열려던 화면, 아니면 홈 */
export function pathAfterLogin(next: string | null) {
  if (!current) return withNext('/login', next);
  if (!current.onboarded) return withNext('/signup/info', next);
  return next ?? homePath();
}

/** 마지막으로 쓴 모드의 홈 */
export function homePath() {
  return current?.isCouncil && savedMode() === 'council' ? '/work' : '/';
}

/** 방문자 화면: 로그인하고 회원가입 정보까지 입력해야 한다. */
export function requireMember({ request }: GuardArgs) {
  const { pathname, search } = new URL(request.url);
  if (!current) {
    if (pathname === '/') return redirect('/landing');
    return redirect(withNext('/login', pathname + search));
  }
  if (!current.onboarded) {
    // 가입을 마치지 않은 사람도 정보를 입력하면 열려던 화면으로 간다.
    return redirect(
      withNext('/signup/info', pathname === '/' ? null : pathname + search),
    );
  }
  // 서비스 주소만 열면 마지막으로 쓴 모드의 홈으로 간다.
  return pathname === '/' && homePath() !== '/' ? redirect(homePath()) : null;
}

/** 학생회 화면(/work): 권한이 없으면 홈으로 */
export function requireCouncil(args: GuardArgs) {
  return requireMember(args) ?? (current?.isCouncil ? null : redirect('/'));
}

/** 유저 목록 관리(/roster): 학생회 임원도 목록 관리자 권한이 없으면 볼 수 없다. */
export function requireRosterAdmin(args: GuardArgs) {
  return (
    requireMember(args) ??
    (current?.isRosterAdmin ? null : redirect(homePath()))
  );
}

/** 로그인·회원가입 첫 화면: 이미 로그인했으면 돌아갈 화면이나 홈으로 */
export function redirectSignedIn({ request }: GuardArgs) {
  return current
    ? redirect(pathAfterLogin(nextOf(new URL(request.url))))
    : null;
}

/** 회원가입 정보 입력: 가입 인증을 마치고 정보 입력이 남은 사람만 */
export function requirePending({ request }: GuardArgs) {
  const next = nextOf(new URL(request.url));
  if (!current) return redirect(withNext('/signup', next));
  return current.onboarded ? redirect(pathAfterLogin(next)) : null;
}
