import 'package:material_ui/material_ui.dart';

import '../../app/shell.dart';
import '../../kit/kit.dart';
import '../activities/activities_api.dart';
import '../activities/activity_widgets.dart';

/// 로그인하지 않은 방문자에게 보이는 첫 화면
class LandingPage extends StatelessWidget {
  const LandingPage({super.key});

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    void login() => open(context, '/login');
    return Scaffold(
      appBar: BrandBar(
        action: KitTextButton('로그인', tone: ButtonTone.accent, onTap: login),
      ),
      body: AsyncView(
        load: listLandingActivities,
        builder: (context, activities) => PageBody(
          spacing: Gap.s800,
          padding: const EdgeInsets.fromLTRB(16, 32, 16, 40),
          bottom: [
            KitButton(
              '회원가입',
              size: ButtonSize.large,
              expand: true,
              onTap: () => open(context, '/signup'),
            ),
            KitButton(
              '로그인',
              size: ButtonSize.large,
              tone: ButtonTone.accent,
              solid: true,
              expand: true,
              onTap: login,
            ),
          ],
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: Gap.s300,
              children: [
                KText(
                  '디미고 학생회는\n여러분을 위해\n일합니다.',
                  header: true,
                  style: KitText.title.strong
                      .copyWith(
                        fontSize: 36,
                        height: 46 / 36,
                        letterSpacing: 36 * -0.03,
                      )
                      .on(c.glyph),
                ),
                KText(
                  '학생회가 일하는 과정을 실시간으로 확인하세요.',
                  style: KitText.body.weak.on(c.glyphSecondary),
                ),
              ],
            ),
            // 활동 상세와 전체 목록은 로그인한 뒤에 볼 수 있다.
            ActivityStatusSection(
              title: '활동 현황',
              moreLabel: '전체 보기',
              activities: activities,
              onMore: login,
              onOpen: (_) => login(),
            ),
            Wrap(
              spacing: Gap.s300,
              children: [
                KitTextButton(
                  '개인정보처리방침',
                  small: true,
                  onTap: () => open(context, '/privacy'),
                ),
                KitTextButton(
                  '이용약관',
                  small: true,
                  onTap: () => open(context, '/terms'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
