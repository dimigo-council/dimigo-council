import 'package:material_ui/material_ui.dart';

import '../../kit/kit.dart';
import 'auth_api.dart';

extension AuthFlowLabel on AuthFlow {
  String get label => this == AuthFlow.login ? '로그인' : '회원가입';
}

/// 로그인·회원가입 화면의 틀: 심볼, 제목, 설명, 내용
class AuthScaffold extends StatelessWidget {
  const AuthScaffold({
    super.key,
    required this.title,
    required this.description,
    required this.children,
    this.bottom = const [],
    this.barTitle = '',
  });

  final String title;
  final String description;
  final List<Widget> children;
  final List<Widget> bottom;
  final String barTitle;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return SubPage(
      title: barTitle,
      plain: true,
      body: PageBody(
        spacing: Gap.s550,
        padding: const EdgeInsets.fromLTRB(20, 28, 20, 40),
        bottom: bottom,
        children: [
          const Align(
            alignment: Alignment.centerLeft,
            child: ExcludeSemantics(child: CouncilSymbol()),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: Gap.s100,
            children: [
              KText(
                title,
                header: true,
                style: KitText.title.strong.on(c.glyph),
              ),
              KText(description, style: KitText.body.weak.on(c.glyphSecondary)),
            ],
          ),
          ...children,
        ],
      ),
    );
  }
}
