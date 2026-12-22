import 'package:dimigo_council/app/app.dart';
import 'package:dimigo_council/core/services.dart';
import 'package:dimigo_council/demo/demo_backend.dart';
import 'package:dimigo_council/demo/demo_data.dart';
import 'package:dimigo_council/features/auth/auth_api.dart';
import 'package:dimigo_council/kit/kit.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

/// 휴대폰 크기로 앱을 연다. [account]가 있으면 그 데모 계정으로 로그인한 채 시작한다.
Future<DemoBackend> openApp(
  WidgetTester tester, {
  String? account,
  Size size = const Size(375, 812),
  double textScale = 1,
  Brightness brightness = Brightness.light,
}) async {
  tester.view
    ..devicePixelRatio = 1
    ..physicalSize = size;
  tester.platformDispatcher
    ..textScaleFactorTestValue = textScale
    ..platformBrightnessTestValue = brightness;
  addTearDown(tester.view.reset);
  addTearDown(tester.platformDispatcher.clearAllTestValues);

  final backend = DemoBackend();
  configureServices(backend: backend);
  if (account != null) {
    await verifyCode(AuthFlow.login, '$account@dimigo.hs.kr', demoCode);
  }
  await tester.pumpWidget(const CouncilApp());
  await tester.pumpAndSettle();
  return backend;
}

GoRouter routerOf(WidgetTester tester) =>
    GoRouter.of(tester.element(find.byType(Scaffold).first));

Future<void> go(WidgetTester tester, String path) async {
  routerOf(tester).go(path);
  await tester.pumpAndSettle();
}

/// 화면의 글자. KText가 넣는 줄바꿈 막기 문자까지 맞춰 찾는다.
Finder text(String value) => find.byWidgetPredicate(
  (widget) =>
      widget is Text &&
      (widget.data ?? widget.textSpan?.toPlainText())?.replaceAll(
            '\u2060',
            '',
          ) ==
          value,
  description: '글자 "$value"',
);

Finder textContaining(String value) => find.byWidgetPredicate(
  (widget) =>
      widget is Text &&
      (widget.data ?? widget.textSpan?.toPlainText() ?? '')
          .replaceAll('\u2060', '')
          .contains(value),
  description: '"$value"이(가) 든 글자',
);

/// 그 글자가 든 버튼을 누른다. 여럿이면 지금 보이는 것, 그중 맨 나중 것.
Future<void> tapText(WidgetTester tester, String value) async {
  final buttons = find.ancestor(
    of: text(value),
    matching: find.byType(Pressable),
  );
  final target = buttons.hitTestable().evaluate().isNotEmpty
      ? buttons.hitTestable().last
      : buttons.last;
  await tester.ensureVisible(target);
  await tester.pumpAndSettle();
  await tester.tap(target);
  await tester.pumpAndSettle();
}

/// [label]이 이름인 입력칸에 쓴다.
Future<void> fill(WidgetTester tester, String label, String value) async {
  final input = find.byWidgetPredicate(
    (widget) => widget is KitInput && widget.semanticLabel == label,
    description: '입력칸 "$label"',
  );
  await tester.ensureVisible(input);
  await tester.enterText(
    find.descendant(of: input, matching: find.byType(EditableText)),
    value,
  );
  await tester.pumpAndSettle();
}
