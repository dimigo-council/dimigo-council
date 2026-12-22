import 'dart:async';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/services.dart';
import '../../kit/kit.dart';
import 'auth_api.dart';
import 'auth_scaffold.dart';

const _nicknameMax = 80;

/// 회원가입 / 정보 입력. 마치면 라우터가 홈으로 옮긴다.
class SignupInfoPage extends StatefulWidget {
  const SignupInfoPage({super.key});

  @override
  State<SignupInfoPage> createState() => _SignupInfoPageState();
}

class _SignupInfoPageState extends State<SignupInfoPage> with ActionState {
  String _nickname = '';
  bool _withProfile = true;
  int? _grade;
  int? _class;
  String _gender = '남성';
  bool _terms = false;
  bool _privacy = false;
  bool _tried = false;

  bool get _nicknameOk => _nickname.trim().isNotEmpty;

  Future<void> _submit() async {
    setState(() => _tried = true);
    if (!_nicknameOk || !_terms || !_privacy) return;
    await run(
      () => signup(
        nickname: _nickname.trim(),
        grade: _withProfile ? _grade : null,
        classNumber: _withProfile && _grade != null ? _class : null,
        gender: _withProfile ? _gender : null,
      ),
      fallback: '가입하지 못했어요. 잠시 후 다시 시도해 주세요.',
    );
  }

  Widget _agreement(
    String label,
    bool checked,
    ValueChanged<bool> onChanged,
    String path,
  ) => Row(
    children: [
      Expanded(
        child: CheckRow(
          label: label,
          checked: checked,
          invalid: _tried && !checked,
          onChanged: onChanged,
        ),
      ),
      KitTextButton(
        '보기',
        small: true,
        onTap: () => unawaited(context.push(path)),
      ),
    ],
  );

  @override
  Widget build(BuildContext context) => AuthScaffold(
    title: '회원가입',
    description: '정보를 입력해 주세요.',
    children: [
      Field(
        label: '닉네임',
        hint: '$_nicknameMax자까지 입력할 수 있어요.',
        error: _tried && !_nicknameOk ? '닉네임을 입력해 주세요.' : null,
        child: KitInput(
          placeholder: '서비스에서 사용할 이름을 입력해 주세요',
          semanticLabel: '닉네임',
          maxLength: _nicknameMax,
          autofillHints: const [AutofillHints.nickname],
          error: _tried && !_nicknameOk,
          onChanged: (value) => setState(() => _nickname = value),
        ),
      ),
      CheckRow(
        label: '학년, 반, 성별 정보도 입력할게요',
        checked: _withProfile,
        onChanged: (value) => setState(() => _withProfile = value),
      ),
      if (_withProfile) ...[
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: Gap.s200,
          children: [
            Expanded(
              child: SelectField<int?>(
                label: '학년',
                items: {
                  null: '선택 안함',
                  for (final n in const [1, 2, 3]) n: '$n학년',
                },
                value: _grade,
                onChanged: (value) => setState(() {
                  _grade = value;
                  if (value == null) _class = null;
                }),
              ),
            ),
            Expanded(
              child: SelectField<int?>(
                label: '반',
                hint: _grade == null ? '학년을 먼저 골라 주세요.' : null,
                enabled: _grade != null,
                items: {null: '선택 안함', for (var n = 1; n <= 6; n++) n: '$n반'},
                value: _class,
                onChanged: (value) => setState(() => _class = value),
              ),
            ),
          ],
        ),
        Field(
          label: '성별',
          child: Segmented(
            items: const {'남성': '남성', '여성': '여성'},
            value: _gender,
            onChanged: (value) => setState(() => _gender = value),
          ),
        ),
      ],
      Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _agreement(
            '이용약관에 동의합니다. (필수)',
            _terms,
            (value) => setState(() => _terms = value),
            '/terms',
          ),
          _agreement(
            '개인정보처리방침에 동의합니다. (필수)',
            _privacy,
            (value) => setState(() => _privacy = value),
            '/privacy',
          ),
        ],
      ),
      if (_tried && !(_terms && _privacy))
        const KitBanner('필수 약관에 모두 동의해 주세요.', tone: BannerTone.negative),
      if (error case final error?) KitBanner(error, tone: BannerTone.negative),
      KitButton(
        '가입 완료',
        size: ButtonSize.large,
        tone: ButtonTone.accent,
        solid: true,
        expand: true,
        onTap: busy ? null : _submit,
      ),
      Center(
        child: KitTextButton(
          '다른 계정으로 로그인',
          onTap: () => unawaited(session.logout()),
        ),
      ),
    ],
  );
}
