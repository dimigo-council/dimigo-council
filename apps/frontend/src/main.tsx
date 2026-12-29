import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { KitGlobalStyle, KitThemeProvider } from './dimi-ui-kit/index.ts';
import { withNext } from './app/next.ts';
import { onSessionEnd, restoreSession } from './app/session.ts';
import { AppGlobalStyle } from './app/shell.ts';
import { reloadOnStaleAssets } from './app/staleAssets.ts';

// iPhone은 글자가 16px보다 작은 칸을 누르면 화면을 확대한다. 두 손가락 확대는 이 값과 상관없이 된다.
if (/iPhone|iPad|iPod/.test(navigator.userAgent))
  document
    .querySelector('meta[name=viewport]')
    ?.setAttribute(
      'content',
      'width=device-width, initial-scale=1.0, maximum-scale=1, viewport-fit=cover',
    );

// 라우트 가드가 로그인 상태를 알 수 있게, 라우터가 첫 화면의 로더를 돌리기 전에 세션을 되살린다.
// 라우터는 만들어지는 순간 첫 화면을 불러오므로 세션을 되살린 뒤에 불러온다.
await restoreSession();
const { router } = await import('./app/router.tsx');
reloadOnStaleAssets(() => router.state.navigation.location);

// 리프레시 토큰이 만료되거나 취소되면 로그인 화면으로 보내고, 다시 로그인하면 보던 화면으로 돌아온다.
onSessionEnd(() => {
  const { pathname, search } = router.state.location;
  if (!/^\/(login|signup|landing|terms|privacy|google)/.test(pathname)) {
    void router.navigate(withNext('/login', pathname + search), {
      replace: true,
    });
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <KitThemeProvider>
      <KitGlobalStyle />
      <AppGlobalStyle />
      <RouterProvider router={router} />
    </KitThemeProvider>
  </StrictMode>,
);
