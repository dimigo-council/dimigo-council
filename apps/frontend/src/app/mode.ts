import { useLocation } from 'react-router';

/**
 * 화면 모드 (HED-06). 주소가 모드를 정한다: /work 아래는 학생회 모드, 나머지는 방문자 모드.
 * 그래서 새로고침하거나 다른 모드의 링크를 열어도 그 화면의 모드로 보인다.
 */
export type Mode = 'visitor' | 'council';

const KEY = 'dimigo-council:mode';

/** 마지막으로 쓴 모드. 주소만으로 모드를 알 수 없을 때(첫 화면, 유저 목록 관리) 쓴다. */
export function savedMode(): Mode {
  try {
    return localStorage.getItem(KEY) === 'visitor' ? 'visitor' : 'council';
  } catch {
    return 'council';
  }
}

export function saveMode(mode: Mode) {
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // 저장하지 못해도 화면은 주소로 모드를 안다.
  }
}

export function useIsCouncil() {
  return /^\/work(\/|$)/.test(useLocation().pathname);
}

/** 지금 모드의 주소로 바꾼다: base('/activities') → 학생회 모드면 /work/activities */
export function useBasePath() {
  const council = useIsCouncil();
  return (path: string) => (council ? `/work${path}` : path);
}
