import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

/// 실제 글꼴로 재야 글자가 넘치는 화면을 찾을 수 있다.
Future<void> testExecutable(FutureOr<void> Function() testMain) async {
  TestWidgetsFlutterBinding.ensureInitialized();
  final pretendard = FontLoader('Pretendard');
  for (final weight in const ['Regular', 'Medium', 'Bold']) {
    pretendard.addFont(rootBundle.load('assets/fonts/Pretendard-$weight.otf'));
  }
  await pretendard.load();
  await testMain();
}
