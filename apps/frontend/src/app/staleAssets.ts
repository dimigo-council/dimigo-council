import { createPath, type Path } from 'react-router';

const KEY = 'dimigo-council:reloaded-at';

/**
 * 탭을 열어 둔 사이 새로 배포하면 화면 파일의 이름이 바뀌어 다른 화면을 불러오지 못한다.
 * 그때는 가려던 주소를 새로 열어 새 파일을 받는다. 방금 다시 열었는데도 안 되면
 * 다른 문제이므로 오류 화면에 맡긴다.
 */
export function reloadOnStaleAssets(target: () => Path | undefined) {
  window.addEventListener('vite:preloadError', () => {
    try {
      if (Date.now() - Number(sessionStorage.getItem(KEY)) < 10_000) return;
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      // 다시 연 것을 기억하지 못하면 끝없이 다시 열 수 있다.
      return;
    }
    const next = target();
    if (next) window.location.assign(createPath(next));
    else window.location.reload();
  });
}
