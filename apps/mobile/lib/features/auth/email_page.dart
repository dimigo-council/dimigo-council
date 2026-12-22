import 'dart:async';

import 'package:flutter_svg/flutter_svg.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/config.dart';
import '../../kit/kit.dart';
import 'auth_api.dart';
import 'auth_scaffold.dart';
import 'demo_login.dart';

/// Google 로고. 브랜드 색은 Google 규정 그대로 쓴다.
const _googleLogo =
    '<svg viewBox="0 0 24 24">'
    '<path fill="#4285F4" d="M21.6 12.23c0-.68-.06-1.36-.18-2.02H12v3.83h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.24c1.9-1.75 2.98-4.33 2.98-7.33Z"/>'
    '<path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.43l-3.24-2.5c-.9.6-2.04.96-3.38.96-2.6 0-4.8-1.76-5.6-4.12H3.06v2.58A10 10 0 0 0 12 22Z"/>'
    '<path fill="#FBBC05" d="M6.4 13.9a6 6 0 0 1 0-3.8V7.52H3.06a10 10 0 0 0 0 8.96L6.4 13.9Z"/>'
    '<path fill="#EA4335" d="M12 5.98c1.47 0 2.79.5 3.82 1.5l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.94 5.52L6.4 10.1C7.2 7.74 9.4 5.98 12 5.98Z"/>'
    '</svg>';

/// 로그인·회원가입 첫 단계: Google 계정 또는 학교 이메일로 인증 코드 받기
class EmailPage extends StatefulWidget {
  const EmailPage({super.key, required this.flow});

  final AuthFlow flow;

  @override
  State<EmailPage> createState() => _EmailPageState();
}

class _EmailPageState extends State<EmailPage> with ActionState {
  String _email = '';
  String? _googleError;

  bool get _login => widget.flow == AuthFlow.login;

  Future<void> _submit() async {
    final email = _email.trim();
    if (!isSchoolEmail(email)) {
      setState(() => error = '@dimigo.hs.kr 계정만 사용할 수 있어요.');
      return;
    }
    final sent = await run(
      () => requestCode(widget.flow, email),
      fallback: '인증 코드를 보내지 못했어요. 잠시 후 다시 시도해 주세요.',
    );
    if (sent && mounted) {
      unawaited(context.push('/${widget.flow.name}/code', extra: email));
    }
  }

  Future<void> _google() async {
    const fallback = 'Google 로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.';
    setState(() => _googleError = null);
    if (!googleAvailable) {
      setState(
        () => _googleError = '아직 앱에서는 Google로 로그인할 수 없어요. 학교 이메일로 이어가 주세요.',
      );
      return;
    }
    // Google은 앱 안 웹뷰 로그인을 막아 두어, 기기의 브라우저에서 연다.
    final opened = await run(() async {
      final url = await googleLoginUrl(widget.flow);
      if (!await launchUrl(url, mode: LaunchMode.externalApplication)) {
        throw StateError('브라우저를 열지 못함');
      }
    }, fallback: fallback);
    if (!opened && mounted) {
      setState(() {
        _googleError = error;
        error = null;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return AuthScaffold(
      title: widget.flow.label,
      description: _login ? '학교 계정으로 로그인해 주세요.' : '학교 계정으로 가입해 주세요.',
      children: [
        KitButton(
          _login ? 'Google 학교 계정으로 로그인' : 'Google 학교 계정으로 가입',
          size: ButtonSize.large,
          expand: true,
          leading: SvgPicture.string(_googleLogo, width: 24, height: 24),
          onTap: busy ? null : _google,
        ),
        if (_googleError case final message?)
          KitBanner(message, tone: BannerTone.negative),
        const KitDivider(),
        Field(
          label: '학교 이메일',
          hint: '@dimigo.hs.kr 계정만 사용할 수 있어요.',
          error: error,
          child: KitInput(
            placeholder: _login
                ? 'studentcouncil@dimigo.hs.kr'
                : '아이디@dimigo.hs.kr',
            semanticLabel: '학교 이메일',
            keyboardType: TextInputType.emailAddress,
            autofillHints: const [AutofillHints.email],
            textInputAction: TextInputAction.done,
            error: error != null,
            onSubmitted: _submit,
            onChanged: (value) => setState(() {
              _email = value;
              error = null;
            }),
          ),
        ),
        KitButton(
          '인증 코드 받기',
          size: ButtonSize.large,
          tone: ButtonTone.accent,
          solid: true,
          expand: true,
          onTap: busy ? null : _submit,
        ),
        Wrap(
          alignment: WrapAlignment.center,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: Gap.s100,
          children: [
            Text(
              _login ? '아직 계정이 없나요?' : '이미 계정이 있나요?',
              style: KitText.callout.weak.on(c.glyphSecondary),
            ),
            KitTextButton(
              _login ? '회원가입' : '로그인',
              tone: ButtonTone.accent,
              onTap: () =>
                  context.pushReplacement(_login ? '/signup' : '/login'),
            ),
          ],
        ),
        if (AppConfig.demo) const DemoLogin(),
      ],
    );
  }
}
