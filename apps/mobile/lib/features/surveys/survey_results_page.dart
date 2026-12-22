import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../kit/kit.dart';
import '../activities/activity_widgets.dart';
import 'surveys_api.dart';

/// 단답형·장문형은 처음에 이만큼만 보여주고 "더보기"로 늘린다.
const _textPage = 3;

/// 설문 결과 (학생회)
class SurveyResultsPage extends StatelessWidget {
  const SurveyResultsPage({super.key, required this.id});

  final int id;

  static String _remaining(Survey survey) {
    final deadline = survey.deadline;
    if (survey.isClosed || deadline == null) return '마감';
    final days = dayDiff(DateTime.now(), deadline);
    return days < 0
        ? '마감'
        : days == 0
        ? '오늘 마감'
        : '$days일';
  }

  @override
  Widget build(BuildContext context) => SubPage(
    title: '설문 결과',
    body: AsyncView(
      load: () => getSurveyResults(id),
      builder: (context, results) {
        final survey = results.survey;
        final activity = survey.activity;
        final period = survey.opensAt == null || survey.deadline == null
            ? '응답 기간 미정'
            : '응답 기간 ${shortDate(survey.opensAt!)}–${shortDate(survey.deadline!)}';
        return PageBody(
          bottom: [
            if (activity != null)
              KitButton(
                '활동 ${activityNo(activity.id)} 보기',
                size: ButtonSize.large,
                tone: ButtonTone.accent,
                solid: true,
                expand: true,
                onTap: () => open(context, '/work/activities/${activity.id}'),
              ),
          ],
          children: [
            KitCard(
              title: survey.title,
              spacing: Gap.s400,
              children: [
                NoteText('$period · 총 ${results.questions.length}문항'),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _Stat('응답자', '${results.respondents}명'),
                    _Stat('참여율', percent(results.participation.clamp(0, 1))),
                    _Stat('마감까지', _remaining(survey)),
                  ],
                ),
              ],
            ),
            for (final (index, question) in results.questions.indexed)
              _QuestionResultCard(
                question,
                index + 1,
                key: ValueKey(question.id),
              ),
          ],
        );
      },
    ),
  );
}

class _Stat extends StatelessWidget {
  const _Stat(this.name, this.value);

  final String name;
  final String value;

  @override
  Widget build(BuildContext context) => Expanded(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(name, style: KitText.footnote.on(context.colors.glyphSecondary)),
        Text(value, style: KitText.headline.strong.on(context.colors.glyph)),
      ],
    ),
  );
}

class _QuestionResultCard extends StatefulWidget {
  const _QuestionResultCard(this.question, this.number, {super.key});

  final QuestionResult question;
  final int number;

  @override
  State<_QuestionResultCard> createState() => _QuestionResultCardState();
}

class _QuestionResultCardState extends State<_QuestionResultCard> {
  int _shown = _textPage;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final question = widget.question;
    final choices = question.type.hasChoices;
    final count = choices ? question.answered : question.answers.length;
    return KitCard(
      title: '문항 ${widget.number} · ${question.title}',
      smallTitle: true,
      spacing: Gap.s400,
      children: [
        KText(
          [
            question.type.label,
            '응답 $count개',
            if (question.type == QuestionType.multiple)
              '응답자 대비 비율이라 합계가 100%를 넘을 수 있습니다',
          ].join(' · '),
          style: KitText.footnote.on(c.glyphSecondary),
        ),
        for (final row in question.rows)
          Semantics(
            label: '${row.label} ${percent(row.ratio)}, ${row.count}명',
            child: ExcludeSemantics(
              child: Column(
                spacing: Gap.s150,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    spacing: Gap.s300,
                    children: [
                      Expanded(
                        child: KText(
                          row.label,
                          style: KitText.callout.on(c.glyph),
                        ),
                      ),
                      Text(
                        '${row.count}명',
                        style: KitText.callout.weak.on(c.glyphSecondary),
                      ),
                      Text(
                        percent(row.ratio),
                        style: KitText.callout.strong.on(c.glyph),
                      ),
                    ],
                  ),
                  ProgressTrack(value: row.ratio, height: 8),
                ],
              ),
            ),
          ),
        if (!choices && question.answers.isEmpty)
          const NoteText('아직 적힌 답이 없어요.'),
        for (final answer in question.answers.take(_shown))
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            decoration: BoxDecoration(color: c.fill, borderRadius: Corner.m),
            child: KText(answer, style: KitText.callout.weak.on(c.glyph)),
          ),
        if (question.answers.length > _shown)
          Center(
            child: KitTextButton(
              '더보기',
              onTap: () => setState(() => _shown += _textPage * 3),
            ),
          ),
      ],
    );
  }
}
