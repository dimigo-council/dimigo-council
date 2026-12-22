import 'dart:async';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../kit/kit.dart';
import 'auth_api.dart';
import 'auth_scaffold.dart';

/// 브라우저의 Google 로그인이 앱 링크로 돌아오는 화면. 마치면 라우터가 홈으로 옮긴다.
class GoogleCallbackPage extends StatefulWidget {
  const GoogleCallbackPage({
    super.key,
    required this.flow,
    required this.params,
  });

  final AuthFlow flow;
  final Map<String, String> params;

  @override
  State<GoogleCallbackPage> createState() => _GoogleCallbackPageState();
}

class _GoogleCallbackPageState extends State<GoogleCallbackPage> {
  String? _error;

  @override
  void initState() {
    super.initState();
    unawaited(_finish());
  }

  Future<void> _finish() async {
    final code = widget.params['code'];
    final state = widget.params['state'];
    if (code == null || state == null) {
      _error = widget.params['error'] == 'access_denied'
          ? 'Google 로그인을 취소했어요.'
          : 'Google 로그인 정보를 받지 못했어요. 처음부터 다시 시도해 주세요.';
      return;
    }
    try {
      await finishGoogle(
        widget.flow,
        code: code,
        state: state,
        iss: widget.params['iss'],
      );
    } on Exception catch (caught) {
      if (!mounted) return;
      setState(
        () => _error = errorMessage(
          caught,
          'Google 로그인을 마치지 못했어요. 잠시 후 다시 시도해 주세요.',
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) => AuthScaffold(
    title: widget.flow.label,
    description: _error == null ? 'Google 계정을 확인하고 있어요.' : '',
    children: [
      if (_error case final error?) ...[
        KitBanner(error, tone: BannerTone.negative),
        KitButton(
          '${widget.flow.label} 화면으로',
          expand: true,
          size: ButtonSize.large,
          tone: ButtonTone.accent,
          onTap: () => context.go('/${widget.flow.name}'),
        ),
      ],
    ],
  );
}
