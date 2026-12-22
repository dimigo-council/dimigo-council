import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../kit/kit.dart';
import '../activities/activity_widgets.dart';
import '../status.dart';
import 'survey_card.dart';
import 'surveys_api.dart';

enum _Sort { deadline, rate }

/// 진행 중인 설문을 마감 임박순으로 먼저, 마감된 설문은 최근 마감순으로 뒤에 둔다.
List<Survey> _sorted(List<Survey> surveys, _Sort sort) {
  int byRate(Survey a, Survey b) => b.participation.compareTo(a.participation);
  final byRateFirst = sort == _Sort.rate;
  return [
    ...surveys.where((item) => !item.isClosed).toList()
      ..sort(byRateFirst ? byRate : compareDeadline),
    ...surveys.where((item) => item.isClosed).toList()
      ..sort(byRateFirst ? byRate : (a, b) => compareDeadline(b, a)),
  ];
}

/// 설문 목록. 학생회 화면에는 "설문 만들기"가 붙는다.
class SurveyListPage extends StatefulWidget {
  const SurveyListPage({super.key, required this.council});

  final bool council;

  @override
  State<SurveyListPage> createState() => _SurveyListPageState();
}

class _SurveyListPageState extends State<SurveyListPage> with ActionState {
  _Sort _sort = _Sort.deadline;

  Future<void> _create() async {
    late int id;
    final done = await run(
      () async => id = await createSurveyDraft(),
      fallback: '설문을 만들지 못했어요.',
    );
    if (done && mounted) open(context, '/work/surveys/$id/edit');
  }

  @override
  Widget build(BuildContext context) => AsyncView(
    load: listSurveys,
    builder: (context, surveys) {
      final c = context.colors;
      return PageBody(
        children: [
          PageHeading(
            '설문',
            actions: [
              if (widget.council)
                KitButton(
                  '설문 만들기',
                  icon: KitIcons.add,
                  tone: ButtonTone.accent,
                  solid: true,
                  onTap: busy ? null : _create,
                ),
            ],
          ),
          if (error case final error?)
            KitBanner(error, tone: BannerTone.negative),
          Align(
            alignment: Alignment.centerLeft,
            child: ChipSelect(
              title: '정렬',
              items: const {_Sort.deadline: '마감 임박순', _Sort.rate: '참여율 높은순'},
              value: _sort,
              onChanged: (value) => setState(() => _sort = value),
            ),
          ),
          if (surveys.isEmpty) const EmptyState('아직 게시된 설문이 없습니다.'),
          for (final survey in _sorted(surveys, _sort))
            KitCard(
              key: ValueKey(survey.id),
              children: [SurveyCardBody(survey, council: widget.council)],
            ),
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: c.translucentTertiary,
              borderRadius: Corner.xl,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: Gap.s100,
              children: [
                KText(
                  '설문 기간이 아니어도 괜찮아요',
                  header: true,
                  style: KitText.body.strong.on(c.glyph),
                ),
                KText(
                  '질문과 건의에 의견을 남기시면 학생회가 검토하고 처리 결과를 알려드려요.',
                  style: KitText.callout.weak.on(c.glyphSecondary),
                ),
                const SizedBox(height: Gap.s200),
                KitButton(
                  '질의하러 가기',
                  expand: true,
                  onTap: () =>
                      context.go(basePath(widget.council, '/inquiries')),
                ),
              ],
            ),
          ),
        ],
      );
    },
  );
}
