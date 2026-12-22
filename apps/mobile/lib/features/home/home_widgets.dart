import 'package:material_ui/material_ui.dart';

import '../../core/services.dart';
import '../../kit/kit.dart';
import '../surveys/survey_card.dart';
import '../surveys/surveys_api.dart';

/// 안녕하세요, 김디미님
class Greeting extends StatelessWidget {
  const Greeting(this.summary, {super.key});

  final String summary;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: Gap.s100,
      children: [
        ListenableBuilder(
          listenable: session,
          builder: (context, _) => KText(
            '안녕하세요, ${session.current?.name ?? ''}님',
            header: true,
            style: KitText.title.strong.on(c.glyph),
          ),
        ),
        KText(summary, style: KitText.body.weak.on(c.glyphSecondary)),
      ],
    );
  }
}

/// "마감 임박 설문" 카드
class UrgentSurveyCard extends StatelessWidget {
  const UrgentSurveyCard({
    super.key,
    required this.surveys,
    required this.council,
  });

  final List<Survey> surveys;
  final bool council;

  @override
  Widget build(BuildContext context) {
    final open = openByDeadline(surveys);
    return KitCard(
      title: '마감 임박 설문',
      aside: AsideText('${open.length}개 진행 중'),
      children: [
        if (open.isEmpty)
          const NoteText('지금 진행 중인 설문이 없어요.')
        else
          SurveyCardBody(open.first, council: council, showResults: false),
      ],
    );
  }
}
