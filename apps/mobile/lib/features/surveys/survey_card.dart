import 'package:material_ui/material_ui.dart';

import '../../kit/kit.dart';
import '../activities/activity_widgets.dart';
import '../status.dart';
import 'surveys_api.dart';

/// 설문 카드의 내용: D-n, 제목, 설명, 참여율, 참여하기·결과 보기.
/// 학생회도 학생과 같은 화면으로 응답한다. 학생용 결과 화면은 아직 없어 누를 수 없다.
class SurveyCardBody extends StatelessWidget {
  const SurveyCardBody(
    this.survey, {
    super.key,
    required this.council,
    this.showResults = true,
  });

  final Survey survey;
  final bool council;
  final bool showResults;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final results = council && showResults
        ? () => open(context, '/work/surveys/${survey.id}/results')
        : null;
    void respond() => open(context, basePath(council, '/surveys/${survey.id}'));

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: Gap.s300,
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: KitBadge(
            survey.dday(),
            tone: survey.isClosed ? BadgeTone.grayscale : BadgeTone.accent,
          ),
        ),
        Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: Gap.s100,
          children: [
            KText(
              survey.title,
              header: true,
              style: KitText.body.strong.on(c.glyph),
            ),
            if (survey.intro.isNotEmpty)
              KText(
                survey.intro,
                style: KitText.callout.weak.on(c.glyphSecondary),
              ),
          ],
        ),
        KitProgress(label: '참여율', value: survey.participation),
        if (survey.isClosed)
          KitButton('결과 보기', expand: true, onTap: results)
        else if (survey.submitted)
          const KitButton('응답 완료', expand: true, onTap: null)
        else
          KitButton(
            !survey.canRespond
                ? '설문 보기'
                : survey.hasDraft
                ? '이어서 참여하기'
                : '참여하기',
            tone: ButtonTone.accent,
            expand: true,
            onTap: respond,
          ),
        if (!survey.isClosed && results != null)
          Center(child: KitTextButton('중간 결과 보기', small: true, onTap: results)),
      ],
    );
  }
}
