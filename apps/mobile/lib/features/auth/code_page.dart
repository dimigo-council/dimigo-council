import 'dart:async';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../kit/kit.dart';
import 'auth_api.dart';
import 'auth_scaffold.dart';

/// 메일로 받은 6자리 인증 코드 입력. 확인하면 라우터가 홈이나 정보 입력으로 옮긴다.
class CodePage extends StatefulWidget {
  const CodePage({super.key, required this.flow, required this.email});

  final AuthFlow flow;
  final String email;

  @override
  State<CodePage> createState() => _CodePageState();
}

class _CodePageState extends State<CodePage> with ActionState {
  String _code = '';
  String? _notice;
  late DateTime _resendAt;
  Timer? _timer;

  bool get _login => widget.flow == AuthFlow.login;

  /// 다시 받을 수 있을 때까지 남은 초. 앱이 뒤로 갔다 와도 맞는다.
  int get _left {
    final left = _resendAt.difference(DateTime.now()).inMilliseconds;
    return left <= 0 ? 0 : (left / 1000).ceil();
  }

  @override
  void initState() {
    super.initState();
    _startCountdown();
  }

  void _startCountdown() {
    _resendAt = DateTime.now().add(const Duration(seconds: resendSeconds));
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (_left == 0) timer.cancel();
      setState(() {});
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!RegExp(r'^\d{6}$').hasMatch(_code)) {
      setState(() => error = '숫자 6자리를 입력해 주세요.');
      return;
    }
    await run(
      () => verifyCode(widget.flow, widget.email, _code),
      fallback: '확인하지 못했어요. 잠시 후 다시 시도해 주세요.',
    );
  }

  Future<void> _resend() async {
    setState(() => _notice = null);
    final sent = await run(
      () => requestCode(widget.flow, widget.email),
      fallback: '코드를 다시 보내지 못했어요. 잠시 후 다시 시도해 주세요.',
    );
    if (!sent) return;
    setState(() => _notice = '코드를 다시 보냈어요. 새 코드를 입력해 주세요.');
    _startCountdown();
  }

  @override
  Widget build(BuildContext context) => AuthScaffold(
    title: '인증 코드 입력',
    description:
        '${widget.email}로 코드를 보냈어요.\n'
        '${_login ? '가입된 계정이면 메일이 도착해요.' : '이미 가입한 주소라면 메일이 오지 않아요.'}',
    children: [
      Field(
        label: '인증 코드',
        hint: _notice ?? '코드는 10분 동안 유효하고, 5번까지 입력할 수 있어요.',
        error: error,
        child: KitInput(
          placeholder: '숫자 6자리',
          semanticLabel: '인증 코드',
          keyboardType: TextInputType.number,
          digitsOnly: true,
          maxLength: 6,
          autofocus: true,
          autofillHints: const [AutofillHints.oneTimeCode],
          error: error != null,
          onSubmitted: _submit,
          onChanged: (value) => setState(() {
            _code = value;
            error = null;
          }),
        ),
      ),
      KitButton(
        _login ? '로그인' : '다음',
        size: ButtonSize.large,
        tone: ButtonTone.accent,
        solid: true,
        expand: true,
        onTap: busy ? null : _submit,
      ),
      Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          KitTextButton('이메일 변경', onTap: () => context.pop()),
          KitTextButton(
            _left > 0 ? '$_left초 후 다시 받기' : '코드 다시 받기',
            onTap: _left > 0 || busy ? null : _resend,
          ),
        ],
      ),
    ],
  );
}
