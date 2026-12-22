import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'helpers.dart';

/// 모든 화면을 열어 본다. 글자가 넘치거나 예외가 나면 Flutter가 테스트를 떨어뜨린다.
/// PDF 화면은 네이티브 엔진이 필요해 뺀다.
const _guest = [
  '/welcome',
  '/login',
  '/signup',
  '/google/login/callback',
  '/terms',
  '/privacy',
];
const _student = [
  '/',
  '/activities',
  '/activities/24',
  '/activities/22',
  '/surveys',
  '/surveys/11',
  '/surveys/9',
  '/inquiries',
  '/inquiries/131',
  '/inquiries/127',
  '/inquiries/new',
  '/records',
  '/no/such/page',
];
const _council = [
  '/work',
  '/work/activities',
  '/work/activities/24',
  '/work/activities/22',
  '/work/activities/new?inquiry=130',
  '/work/activities/24/history/new',
  '/work/tasks',
  '/work/tasks/45',
  '/work/tasks/43',
  '/work/tasks/45/edit',
  '/work/tasks/new?activity=24',
  '/work/surveys',
  '/work/surveys/10',
  '/work/surveys/11/results',
  '/work/surveys/11/edit',
  '/work/inquiries',
  '/work/inquiries/130',
  '/work/inquiries/128',
  '/work/records',
  '/work/members',
];

/// 끝까지 내려 보며 화면 전체를 그린다.
Future<void> _scrollThrough(WidgetTester tester) async {
  final scrollable = find
      .byWidgetPredicate(
        (it) => it is Scrollable && it.axisDirection == AxisDirection.down,
      )
      .hitTestable();
  if (scrollable.evaluate().isEmpty) return;
  for (var i = 0; i < 12; i++) {
    await tester.drag(scrollable.first, const Offset(0, -600));
    await tester.pump();
  }
  await tester.pumpAndSettle();
}

void main() {
  final variants = [
    ('기본', const Size(375, 812), 1.0, Brightness.light),
    ('작은 화면 · 큰 글씨 · 어두운 테마', const Size(320, 640), 1.5, Brightness.dark),
  ];
  for (final (name, size, scale, brightness) in variants) {
    for (final (account, paths) in [
      (null, _guest),
      ('student', _student),
      ('council', _council),
      ('admin', const ['/work/members', '/work']),
    ]) {
      testWidgets('$name: ${account ?? '로그인 전'}', (tester) async {
        await openApp(
          tester,
          account: account,
          size: size,
          textScale: scale,
          brightness: brightness,
        );
        final problems = <String>[];
        for (final path in paths) {
          await go(tester, path);
          if (tester.takeException() case final Object error) {
            problems.add('$path 열기: $error');
          }
          await _scrollThrough(tester);
          if (tester.takeException() case final Object error) {
            problems.add('$path 스크롤: $error');
          }
          expect(
            find.byType(CircularProgressIndicator),
            findsNothing,
            reason: path,
          );
          expect(textContaining('불러오지 못했'), findsNothing, reason: path);
        }
        expect(problems, isEmpty);
      });
    }
  }
}
