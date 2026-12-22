import 'package:material_ui/material_ui.dart';

import '../core/api_error.dart';

/// 요청을 보내는 동안 버튼을 막고([busy]), 실패하면 문구를 남긴다([error]).
mixin ActionState<T extends StatefulWidget> on State<T> {
  bool busy = false;
  String? error;

  /// 끝까지 성공하면 true
  Future<bool> run(
    Future<void> Function() action, {
    required String fallback,
  }) async {
    if (busy) return false;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await action();
      return mounted;
    } on Object catch (caught) {
      if (mounted) setState(() => error = errorMessage(caught, fallback));
      return false;
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }
}
