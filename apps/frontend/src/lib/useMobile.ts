import { useSyncExternalStore } from 'react';

/** 이 폭까지는 Figma의 모바일 화면으로 그린다. */
const QUERY = '(max-width: 600px)';
export const mobile = `@media ${QUERY}`;

const media = window.matchMedia(QUERY);

function subscribe(listener: () => void) {
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

/** 배치만 다르면 CSS의 mobile을, 순서나 내용이 다르면 이것을 쓴다. */
export const useMobile = () =>
  useSyncExternalStore(subscribe, () => media.matches);
