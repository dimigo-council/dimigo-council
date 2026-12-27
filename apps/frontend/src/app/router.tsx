import { lazy, Suspense, type ComponentType } from 'react';
import {
  createBrowserRouter,
  redirect,
  type LoaderFunction,
  type LoaderFunctionArgs,
  type RouteObject,
  type ShouldRevalidateFunction,
} from 'react-router';
import { RouteErrorPage } from '../pages/RouteErrorPage.tsx';
import {
  CouncilLayout,
  CurrentModeLayout,
  PublicLayout,
  VisitorLayout,
} from './AppLayout.tsx';
import {
  redirectSignedIn,
  requireCouncil,
  requireMember,
  requirePending,
  requireRosterAdmin,
} from './session.ts';

type Guard = (args: LoaderFunctionArgs) => Response | null;
interface Screen {
  Component: ComponentType;
  loader?: LoaderFunction;
}

/**
 * 화면 하나. 부모의 가드와 자식의 로더는 동시에 돌기 때문에, 가드에 걸리는 사람이
 * 화면의 API를 부르지 않도록 로더 앞에서도 같은 가드를 확인한다.
 */
function screens(
  guard: Guard,
  routes: Record<string, () => Promise<Screen>>,
  options?: { shouldRevalidate: ShouldRevalidateFunction },
): RouteObject[] {
  return Object.entries(routes).map(([path, load]) => ({
    ...(path ? { path } : { index: true as const }),
    ...options,
    lazy: async () => {
      const { Component, loader } = await load();
      return {
        Component,
        loader: (args: LoaderFunctionArgs) =>
          guard(args) ?? loader?.(args) ?? null,
      };
    },
  }));
}

const activities = () => import('../features/activities/ActivityListPage.tsx');
const activity = () => import('../features/activities/ActivityDetailPage.tsx');
const surveys = () => import('../features/surveys/SurveyListPage.tsx');
const surveyEdit = () => import('../features/surveys/SurveyEditPage.tsx');
const inquiry = () => import('../features/inquiries/InquiryPage.tsx');
const records = () => import('../features/records/RecordPages.tsx');
const search = () => import('../features/search/SearchPage.tsx');
const chat = () => import('../features/chat/ChatPage.tsx');
const auth = () => import('../features/auth/AuthPages.tsx');

/** 방문자 모드와 학생회 모드에서 똑같은 화면 */
const shared = {
  'surveys/:surveyId': async () => {
    const m = await import('../features/surveys/SurveyResponsePage.tsx');
    return { Component: m.SurveyResponsePage, loader: m.surveyLoader };
  },
  records: async () => {
    const m = await records();
    return { Component: m.RecordListPage, loader: m.recordListLoader };
  },
  'records/:recordId': async () => {
    const m = await records();
    return { Component: m.RecordViewerPage, loader: m.recordLoader };
  },
  // 모바일에서만 메뉴로 여는 화면. 넓은 화면에서는 헤더가 같은 일을 한다.
  more: async () => {
    const m = await import('../pages/MenuPage.tsx');
    return { Component: m.MenuPage };
  },
  notifications: async () => {
    const m = await import('../features/notifications/NotificationsPage.tsx');
    return { Component: m.NotificationsPage };
  },
  'settings/notifications': async () => {
    const m =
      await import('../features/notifications/NotificationSettingsPage.tsx');
    return { Component: m.NotificationSettingsPage, loader: m.settingsLoader };
  },
};

/**
 * 받아 둔 목록에서 거르기만 하는 화면. 필터나 펼친 항목이 바뀌어 주소의 매개변수만
 * 달라졌으면 다시 불러오지 않는다.
 */
const filteredHere = {
  shouldRevalidate: ({
    currentUrl,
    nextUrl,
    defaultShouldRevalidate,
  }: Parameters<ShouldRevalidateFunction>[0]) =>
    currentUrl.pathname === nextUrl.pathname &&
    currentUrl.search !== nextUrl.search
      ? false
      : defaultShouldRevalidate,
};

const inquiryScreen = async () => {
  const m = await inquiry();
  return { Component: m.InquiryPage, loader: m.inquiryListLoader };
};

const visitorRoutes: RouteObject[] = [
  ...screens(requireMember, {
    '': async () => {
      const m = await import('../pages/HomePage.tsx');
      return { Component: m.HomePage, loader: m.homeLoader };
    },
    'activities/:activityId': async () => {
      const m = await activity();
      return { Component: m.ActivityDetailPage, loader: m.activityLoader };
    },
    surveys: async () => {
      const m = await surveys();
      return { Component: m.SurveyListPage, loader: m.surveyListLoader };
    },
    search: async () => {
      const m = await search();
      return { Component: m.SearchPage, loader: m.searchLoader };
    },
    ...shared,
  }),
  ...screens(
    requireMember,
    {
      activities: async () => {
        const m = await activities();
        return { Component: m.ActivityListPage, loader: m.activityListLoader };
      },
      inquiries: inquiryScreen,
      'inquiries/new': inquiryScreen,
    },
    filteredHere,
  ),
];

const councilRoutes: RouteObject[] = [
  ...screens(requireCouncil, {
    '': async () => {
      const m = await import('../pages/CouncilHomePage.tsx');
      return { Component: m.CouncilHomePage, loader: m.councilHomeLoader };
    },
    'activities/new': async () => {
      const m = await import('../features/activities/ActivityNewPage.tsx');
      return { Component: m.ActivityNewPage, loader: m.activityNewLoader };
    },
    'activities/:activityId': async () => {
      const m = await activity();
      return {
        Component: m.ActivityDetailPage,
        loader: m.councilActivityLoader,
      };
    },
    'activities/:activityId/edit': async () => {
      const m = await import('../features/activities/ActivityEditPage.tsx');
      return { Component: m.ActivityEditPage, loader: m.activityEditLoader };
    },
    'tasks/new': async () => {
      const m = await import('../features/tasks/TaskNewPage.tsx');
      return { Component: m.TaskNewPage, loader: m.taskNewLoader };
    },
    'tasks/:taskId': async () => {
      const m = await import('../features/tasks/TaskDetailPage.tsx');
      return { Component: m.TaskDetailPage, loader: m.taskLoader };
    },
    surveys: async () => {
      const m = await surveys();
      return { Component: m.SurveyListPage, loader: m.councilSurveyListLoader };
    },
    'surveys/new': async () => {
      const m = await surveyEdit();
      return { Component: m.SurveyEditPage, loader: m.surveyEditLoader };
    },
    'surveys/:surveyId/edit': async () => {
      const m = await surveyEdit();
      return { Component: m.SurveyEditPage, loader: m.surveyEditLoader };
    },
    'surveys/:surveyId/results': async () => {
      const m = await import('../features/surveys/SurveyResultsPage.tsx');
      return { Component: m.SurveyResultsPage, loader: m.surveyResultsLoader };
    },
    calendar: async () => {
      const m = await import('../features/calendar/CalendarPage.tsx');
      return { Component: m.CalendarPage, loader: m.calendarLoader };
    },
    search: async () => {
      const m = await search();
      return { Component: m.SearchPage, loader: m.councilSearchLoader };
    },
    ...shared,
  }),
  ...screens(
    requireCouncil,
    {
      activities: async () => {
        const m = await activities();
        return {
          Component: m.ActivityListPage,
          loader: m.councilActivityListLoader,
        };
      },
      tasks: async () => {
        const m = await import('../features/tasks/TaskListPage.tsx');
        return { Component: m.TaskListPage, loader: m.taskListLoader };
      },
      inquiries: async () => {
        const m = await import('../features/inquiries/InquiryInboxPage.tsx');
        return { Component: m.InquiryInboxPage, loader: m.inquiryInboxLoader };
      },
      chat: async () => {
        const m = await chat();
        return { Component: m.ChatPage, loader: m.chatLoader };
      },
      'chat/:roomId': async () => {
        const m = await chat();
        return { Component: m.ChatPage, loader: m.chatLoader };
      },
    },
    filteredHere,
  ),
];

/** 로그인하지 않아도 여는 화면 */
const publicRoutes: RouteObject[] = [
  ...screens(() => null, {
    landing: async () => {
      const m = await import('../pages/LandingPage.tsx');
      return { Component: m.LandingPage, loader: m.landingLoader };
    },
    terms: async () => ({
      Component: (await import('../pages/PolicyPage.tsx')).TermsPage,
    }),
    privacy: async () => ({
      Component: (await import('../pages/PolicyPage.tsx')).PrivacyPage,
    }),
    // Google이 돌려보내는 주소. Google OAuth 클라이언트에 등록한 주소와 같아야 한다.
    'google/signup/callback': async () => {
      const { GoogleCallbackPage } = await auth();
      return { Component: () => <GoogleCallbackPage flow="signup" /> };
    },
    'google/login/callback': async () => {
      const { GoogleCallbackPage } = await auth();
      return { Component: () => <GoogleCallbackPage flow="login" /> };
    },
  }),
  ...screens(redirectSignedIn, {
    login: async () => ({ Component: (await auth()).LoginPage }),
    'login/code': async () => {
      const { CodePage } = await auth();
      return { Component: () => <CodePage flow="login" /> };
    },
    signup: async () => ({ Component: (await auth()).SignupPage }),
    'signup/code': async () => {
      const { CodePage } = await auth();
      return { Component: () => <CodePage flow="signup" /> };
    },
  }),
  ...screens(requirePending, {
    'signup/info': async () => ({ Component: (await auth()).SignupInfoPage }),
  }),
];

const devRoutes: RouteObject[] = [];
if (import.meta.env.DEV) {
  const DimiUiKitPreview = lazy(
    () => import('../dimi-ui-kit/DimiUiKitPreview.tsx'),
  );
  devRoutes.push({
    path: 'dimi-ui-kit',
    element: (
      <Suspense>
        <DimiUiKitPreview />
      </Suspense>
    ),
  });
}

const notFound: RouteObject = {
  path: '*',
  lazy: async () => ({
    Component: (await import('../pages/NotFoundPage.tsx')).NotFoundPage,
  }),
};

/** 가드를 거친 뒤 화면 틀 안에 자식 화면을 그린다. 화면의 오류도 틀 안에서 보인다. */
function layout(
  Component: ComponentType,
  children: RouteObject[],
  { path, guard }: { path?: string; guard?: Guard } = {},
): RouteObject {
  return {
    path,
    Component,
    loader: guard,
    HydrateFallback: () => null,
    children: [{ errorElement: <RouteErrorPage />, children }],
  };
}

export const router = createBrowserRouter([
  layout(PublicLayout, [...publicRoutes, notFound]),
  layout(VisitorLayout, visitorRoutes, { path: '/', guard: requireMember }),
  layout(CouncilLayout, councilRoutes, {
    path: 'work',
    guard: requireCouncil,
  }),
  layout(
    CurrentModeLayout,
    screens(requireRosterAdmin, {
      '': async () => {
        const m = await import('../features/members/RosterPage.tsx');
        return { Component: m.RosterPage, loader: m.rosterLoader };
      },
    }),
    { path: 'roster', guard: requireRosterAdmin },
  ),
  // 전에 쓰던 유저 목록 관리 주소
  { path: 'work/members', loader: () => redirect('/roster') },
  ...devRoutes,
]);
