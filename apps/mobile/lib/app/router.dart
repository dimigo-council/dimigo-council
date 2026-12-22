import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../core/api_error.dart';
import '../core/services.dart';
import '../features/activities/activity_detail_page.dart';
import '../features/activities/activity_list_page.dart';
import '../features/activities/activity_new_page.dart';
import '../features/activities/history_form_page.dart';
import '../features/auth/auth_api.dart';
import '../features/auth/code_page.dart';
import '../features/auth/email_page.dart';
import '../features/auth/google_callback_page.dart';
import '../features/auth/signup_info_page.dart';
import '../features/home/council_home_page.dart';
import '../features/home/landing_page.dart';
import '../features/home/student_home_page.dart';
import '../features/inquiries/inquiry_detail_page.dart';
import '../features/inquiries/inquiry_list_page.dart';
import '../features/inquiries/inquiry_new_page.dart';
import '../features/members/member_page.dart';
import '../features/policy/policy_content.g.dart';
import '../features/policy/policy_page.dart';
import '../features/records/record_pages.dart';
import '../features/surveys/survey_edit_page.dart';
import '../features/surveys/survey_list_page.dart';
import '../features/surveys/survey_response_page.dart';
import '../features/surveys/survey_results_page.dart';
import '../features/tasks/task_board_page.dart';
import '../features/tasks/task_detail_page.dart';
import '../features/tasks/task_form_page.dart';
import '../kit/kit.dart';
import 'shell.dart';

/// 로그인하지 않아도 볼 수 있는 화면
bool _isPublic(String path) =>
    path == '/welcome' ||
    path == '/terms' ||
    path == '/privacy' ||
    path == '/login' ||
    path == '/login/code' ||
    path == '/signup' ||
    path == '/signup/code' ||
    path.startsWith('/google/');

/// 로그인 상태와 권한에 맞지 않는 화면이면 갈 곳을 돌려준다. 주소는 웹과 같다.
String? guard(String path) {
  final me = session.current;
  if (me == null) {
    if (_isPublic(path)) return null;
    return path == '/' ? '/welcome' : '/login';
  }
  if (path == '/terms' || path == '/privacy') return null;
  if (!me.onboarded) return path == '/signup/info' ? null : '/signup/info';
  if (_isPublic(path) || path == '/signup/info') return '/';
  if (path == '/work/members') {
    return me.isCouncil || me.isAdmin ? null : '/';
  }
  if (path == '/work' || path.startsWith('/work/')) {
    return me.isCouncil ? null : '/';
  }
  return null;
}

int _id(GoRouterState state) => int.tryParse(state.pathParameters['id']!) ?? 0;

GoRoute _page(
  String path,
  Widget Function(GoRouterState state) build, {
  bool dialog = false,
}) => GoRoute(
  path: path,
  pageBuilder: (context, state) => MaterialPage(
    key: state.pageKey,
    fullscreenDialog: dialog,
    child: build(state),
  ),
);

/// 아래 탭 하나
StatefulShellBranch _tab(
  String path,
  Widget Function(GoRouterState state) build,
) => StatefulShellBranch(
  routes: [
    GoRoute(
      path: path,
      pageBuilder: (context, state) =>
          NoTransitionPage(key: state.pageKey, child: build(state)),
    ),
  ],
);

/// 학생 화면과 학생회 화면이 함께 쓰는 상세 화면
List<GoRoute> _details({required bool council}) {
  final base = council ? '/work' : '';
  return [
    if (council)
      _page(
        '/work/activities/new',
        (state) => ActivityNewPage(
          inquiryId: int.tryParse(state.uri.queryParameters['inquiry'] ?? ''),
          restore: state.uri.queryParameters.containsKey('draft'),
        ),
      ),
    _page(
      '$base/activities/:id',
      (state) => ActivityDetailPage(id: _id(state), council: council),
    ),
    if (!council) _page('/inquiries/new', (_) => const InquiryNewPage()),
    _page(
      '$base/inquiries/:id',
      (state) => InquiryDetailPage(id: _id(state), council: council),
    ),
    _page('$base/surveys/:id', (state) => SurveyResponsePage(id: _id(state))),
    _page(
      '$base/records/:id',
      (state) => RecordViewerPage(id: state.pathParameters['id']!),
    ),
  ];
}

GoRouter createRouter({String? initialLocation}) => GoRouter(
  initialLocation: initialLocation,
  refreshListenable: session,
  redirect: (context, state) => guard(state.uri.path),
  errorBuilder: (context, state) => SubPage(
    title: '찾을 수 없는 화면',
    body: ErrorView(
      error: const NotFoundException('주소가 바뀌었거나 없는 화면입니다.'),
      onRetry: () => context.go('/'),
      retryLabel: '홈으로',
    ),
  ),
  routes: [
    StatefulShellRoute.indexedStack(
      builder: (context, state, shell) =>
          AppShell(shell: shell, council: false),
      branches: [
        _tab('/', (_) => const StudentHomePage()),
        _tab('/activities', (_) => const ActivityListPage(council: false)),
        _tab('/surveys', (_) => const SurveyListPage(council: false)),
        _tab(
          '/inquiries',
          (state) => InquiryListPage(
            council: false,
            mineOnly: state.uri.queryParameters.containsKey('mine'),
          ),
        ),
        _tab('/records', (_) => const RecordListPage(council: false)),
      ],
    ),
    StatefulShellRoute.indexedStack(
      builder: (context, state, shell) => AppShell(shell: shell, council: true),
      branches: [
        _tab('/work', (_) => const CouncilHomePage()),
        _tab('/work/activities', (_) => const ActivityListPage(council: true)),
        _tab('/work/tasks', (_) => const TaskBoardPage()),
        _tab('/work/surveys', (_) => const SurveyListPage(council: true)),
        _tab('/work/inquiries', (_) => const InquiryListPage(council: true)),
      ],
    ),

    /* 학생회만 있는 화면. /:id보다 먼저 둔다. */
    _page(
      '/work/tasks/new',
      (state) => TaskNewPage(
        activityId: int.tryParse(state.uri.queryParameters['activity'] ?? ''),
      ),
    ),
    _page('/work/tasks/:id', (state) => TaskDetailPage(id: _id(state))),
    _page('/work/tasks/:id/edit', (state) => TaskEditPage(id: _id(state))),
    _page(
      '/work/activities/:id/history/new',
      (state) => HistoryFormPage(activityId: _id(state)),
    ),
    _page('/work/surveys/:id/edit', (state) => SurveyEditPage(id: _id(state))),
    _page(
      '/work/surveys/:id/results',
      (state) => SurveyResultsPage(id: _id(state)),
    ),
    _page(
      '/work/records',
      (_) => const SubPage(title: '활동 기록', body: RecordListPage(council: true)),
    ),
    _page('/work/members', (_) => const MemberPage()),
    ..._details(council: true),
    ..._details(council: false),

    /* 로그인 전 */
    _page('/welcome', (_) => const LandingPage()),
    for (final flow in AuthFlow.values) ...[
      _page('/${flow.name}', (_) => EmailPage(flow: flow)),
      // 이메일은 주소에 남기지 않고 화면 상태로 넘긴다.
      GoRoute(
        path: '/${flow.name}/code',
        redirect: (context, state) =>
            state.extra is String ? null : '/${flow.name}',
        builder: (context, state) =>
            CodePage(flow: flow, email: state.extra! as String),
      ),
      _page(
        '/google/${flow.name}/callback',
        (state) =>
            GoogleCallbackPage(flow: flow, params: state.uri.queryParameters),
      ),
    ],
    _page('/signup/info', (_) => const SignupInfoPage()),
    _page('/terms', (_) => const PolicyPage(termsDocument)),
    _page('/privacy', (_) => const PolicyPage(privacyDocument)),
  ],
);
