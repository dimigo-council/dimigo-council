import 'package:material_ui/material_ui.dart';

import '../../kit/kit.dart';
import 'auth_api.dart';

/// 데모 빌드(DEMO=true)에서만 보인다: 메일 없이 예시 계정으로 둘러본다.
class DemoLogin extends StatelessWidget {
  const DemoLogin({super.key});

  static const _accounts = {
    '학생으로 둘러보기': 'student@dimigo.hs.kr',
    '학생회로 둘러보기': 'council@dimigo.hs.kr',
    '관리자로 둘러보기': 'admin@dimigo.hs.kr',
  };

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    spacing: Gap.s200,
    children: [
      const KitBanner('데모 앱이에요. 예시 데이터만 보이고 서버에 연결하지 않아요.'),
      for (final MapEntry(key: label, value: email) in _accounts.entries)
        KitButton(
          label,
          expand: true,
          onTap: () => verifyCode(AuthFlow.login, email, '000000'),
        ),
    ],
  );
}
