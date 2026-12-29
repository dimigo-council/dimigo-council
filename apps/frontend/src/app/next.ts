import { useLocation, type Path } from 'react-router';

/**
 * 로그인한 뒤 돌아갈 화면. 로그인·회원가입 화면의 주소에 ?next=로 들고 다닌다.
 * Google에서 돌아오는 주소는 등록한 주소와 똑같아야 해서 ?next=를 붙일 수 없다.
 * 대신 서버가 state 뒤에 붙인 값(`임의값.base64url(next)`)에서 읽는다.
 */

/** 서버가 받는 길이 (googleStartDtoSchema) */
const MAX_LENGTH = 1024;

/** 이 서비스 안의 주소만 돌려준다. 링크에 넣은 다른 사이트로 보내지 않는다. */
function innerPath(next: string | null | undefined): string | null {
  if (!next?.startsWith('/') || next.length > MAX_LENGTH) return null;
  try {
    const url = new URL(next, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    const path = url.pathname + url.search;
    // '/.//example.com'처럼 정리하고 나면 다른 사이트가 되는 주소
    return path.startsWith('//') ? null : path;
  } catch {
    return null;
  }
}

function fromState(state: string | null) {
  const encoded = state?.split('.')[1];
  if (!encoded) return null;
  try {
    const bytes = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder().decode(
      Uint8Array.from(bytes, (char) => char.charCodeAt(0)),
    );
  } catch {
    return null;
  }
}

export function nextOf({
  pathname,
  search,
}: Pick<Path, 'pathname' | 'search'>) {
  const params = new URLSearchParams(search);
  return innerPath(
    pathname.startsWith('/google/')
      ? fromState(params.get('state'))
      : params.get('next'),
  );
}

/** 로그인·회원가입 화면의 주소에 돌아갈 화면을 붙인다. */
export function withNext(path: string, next: string | null) {
  const inner = innerPath(next);
  return inner ? `${path}?${new URLSearchParams({ next: inner })}` : path;
}

/** 지금 주소가 들고 있는 돌아갈 화면 */
export function useNext() {
  return nextOf(useLocation());
}
