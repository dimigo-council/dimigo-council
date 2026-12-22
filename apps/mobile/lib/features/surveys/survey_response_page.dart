import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../kit/kit.dart';
import 'surveys_api.dart';

/// 한 화면에 보이는 문항 수
const _perPage = 2;

/// 설문 참여. 두 문항씩 넘기고, 마지막에 답변을 확인한 뒤 제출한다.
class SurveyResponsePage extends StatelessWidget {
  const SurveyResponsePage({super.key, required this.id});

  final int id;

  @override
  Widget build(BuildContext context) => SubPage(
    title: '설문 참여',
    plain: true,
    body: AsyncView(
      load: () => openSurvey(id),
      builder: (context, survey) => _SurveyForm(survey),
    ),
  );
}

class _SurveyForm extends StatefulWidget {
  const _SurveyForm(this.survey);

  final Survey survey;

  @override
  State<_SurveyForm> createState() => _SurveyFormState();
}

class _SurveyFormState extends State<_SurveyForm> with ActionState {
  final _scroll = ScrollController();
  late final Answers _answers = surveyDraft(widget.survey.id);
  int _page = 0;
  bool _tried = false;

  Survey get _survey => widget.survey;
  int get _total => _survey.questions.length;
  int get _pageCount => (_total / _perPage).ceil();

  /// 마지막 페이지 다음은 답변 확인
  bool get _reviewing => _page == _pageCount;

  /// 응답은 한 번만 낼 수 있고, 마감됐거나 응답 대상이 아니면 볼 수만 있다.
  bool get _locked =>
      _survey.isClosed || _survey.submitted || !_survey.canRespond;

  List<Question> get _shown =>
      _survey.questions.skip(_page * _perPage).take(_perPage).toList();

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  void _goTo(int page) {
    FocusScope.of(context).unfocus();
    setState(() {
      _page = page;
      _tried = false;
      error = null;
    });
    if (_scroll.hasClients) _scroll.jumpTo(0);
  }

  void _next() {
    final missing = _shown.any(
      (item) => item.required && !isAnswered(_answers[item.id]),
    );
    if (!_locked && missing) {
      setState(() => _tried = true);
      return;
    }
    _goTo(_page + 1);
  }

  void _answer(Question question, Object value) {
    setState(() => _answers[question.id] = value);
    // 뒤로 나갔다 와도 이어 쓸 수 있게 적는 대로 기억한다.
    saveAnswers(_survey.id, _answers);
  }

  Future<void> _submit() async {
    final ok = await showConfirm(
      context,
      title: '응답을 제출할까요?',
      message: '제출한 뒤에는 응답을 고칠 수 없습니다.',
      confirm: '제출하기',
    );
    if (!ok || !mounted) return;
    final done = await run(
      () => submitResponse(_survey.id, _answers),
      fallback: '제출하지 못했습니다. 잠시 후 다시 시도해 주세요.',
    );
    if (!done || !mounted) return;
    showToast(context, '응답을 제출했어요. 참여해 주셔서 고마워요.');
    context.canPop() ? context.pop() : context.go('/surveys');
  }

  String get _note {
    if (_survey.isClosed) return '마감된 설문입니다. 응답을 새로 낼 수 없습니다.';
    if (_survey.submitted) {
      return '이미 응답한 설문입니다. 응답은 한 번만 낼 수 있고 고칠 수 없습니다.';
    }
    if (!_survey.canRespond) {
      return _survey.collectsClass
          ? '응답 대상이 아닙니다. 학년·반을 수집하는 설문은 회원가입 때 학년·반을 입력한 학생만 응답할 수 있습니다.'
          : '응답 대상(${_survey.audience})이 아닙니다.';
    }
    return _reviewing
        ? '제출한 뒤에는 응답을 고칠 수 없습니다.'
        : '$_total문항을 모두 완료한 뒤 답변을 확인하고 제출할 수 있습니다.';
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return PopScope(
      // 뒤로 가기는 앞 문항으로, 첫 문항에서는 화면을 나간다.
      canPop: _page == 0,
      onPopInvokedWithResult: (popped, _) {
        if (!popped) _goTo(_page - 1);
      },
      child: Column(
        children: [
          ProgressTrack(value: _page / _pageCount, height: 3),
          Expanded(
            child: PageBody(
              controller: _scroll,
              spacing: Gap.s600,
              padding: const EdgeInsets.fromLTRB(20, 24, 20, 32),
              bottom: [
                if (_page > 0)
                  KitButton(
                    '이전',
                    size: ButtonSize.large,
                    expand: true,
                    onTap: () => _goTo(_page - 1),
                  ),
                if (!_reviewing)
                  KitButton(
                    _page == _pageCount - 1 ? '답변 확인' : '다음 문항',
                    size: ButtonSize.large,
                    tone: ButtonTone.accent,
                    solid: true,
                    expand: true,
                    onTap: _next,
                  )
                else if (!_locked)
                  KitButton(
                    '제출하기',
                    size: ButtonSize.large,
                    tone: ButtonTone.accent,
                    solid: true,
                    expand: true,
                    onTap: busy ? null : _submit,
                  ),
              ],
              children: [
                if (_page == 0 || _reviewing) _intro(c),
                if (_locked) KitBanner(_note),
                if (_reviewing)
                  for (final (index, question) in _survey.questions.indexed)
                    _ReviewRow(
                      '${index + 1} / $_total · ${question.title}',
                      _answers[question.id],
                    )
                else
                  for (final (index, question) in _shown.indexed)
                    QuestionField(
                      key: ValueKey(question.id),
                      question: question,
                      number: _page * _perPage + index + 1,
                      total: _total,
                      value: _answers[question.id],
                      enabled: !_locked,
                      error:
                          _tried &&
                              question.required &&
                              !isAnswered(_answers[question.id])
                          ? '이 문항에 답해 주세요.'
                          : null,
                      onChanged: (value) => _answer(question, value),
                    ),
                if (error case final error?)
                  KitBanner(error, tone: BannerTone.negative),
                if (!_locked)
                  KText(
                    _note,
                    textAlign: TextAlign.center,
                    style: KitText.footnote.weak.on(c.glyphSecondary),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _intro(KitColors c) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    spacing: Gap.s200,
    children: [
      KText(
        '${_survey.isClosed ? '마감' : '진행 중'} · $_total문항'
        ' · 약 ${estimatedMinutes(_total)}분 · ${_survey.closesText} 마감',
        style: KitText.footnote.on(c.onAccentSoft),
      ),
      KText(
        _survey.title,
        header: true,
        style: KitText.title.strong.on(c.glyph),
      ),
      if (!_reviewing) ...[
        if (_survey.intro.isNotEmpty)
          KText(_survey.intro, style: KitText.body.weak.on(c.glyphSecondary)),
        KText(
          respondentNotice(_survey.collectsClass),
          style: KitText.footnote.weak.on(c.glyphSecondary),
        ),
      ],
    ],
  );
}

class _ReviewRow extends StatelessWidget {
  const _ReviewRow(this.title, this.value);

  final String title;
  final Object? value;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final answered = isAnswered(value);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: Gap.s100,
      children: [
        KText(title, style: KitText.callout.on(c.glyphSecondary)),
        KText(
          !answered
              ? '답하지 않음'
              : value is List<String>
              ? (value! as List<String>).join(', ')
              : '$value',
          style: KitText.body.strong.on(answered ? c.glyph : c.glyphTertiary),
        ),
      ],
    );
  }
}

/// 설문 문항 하나. 단일 선택은 라디오, 복수 선택은 체크박스, 단답형과 장문형은 입력칸.
class QuestionField extends StatelessWidget {
  const QuestionField({
    super.key,
    required this.question,
    required this.number,
    required this.total,
    required this.value,
    required this.onChanged,
    required this.enabled,
    this.error,
  });

  final Question question;

  /// 1부터
  final int number;
  final int total;
  final Object? value;
  final ValueChanged<Object> onChanged;
  final bool enabled;
  final String? error;

  Widget _option(String option) {
    if (question.type == QuestionType.single) {
      return OptionCard(
        title: option,
        checked: value == option,
        onTap: enabled ? () => onChanged(option) : null,
      );
    }
    final selected = switch (value) {
      final List<String> list => list,
      _ => const <String>[],
    };
    final checked = selected.contains(option);
    final max = question.maxSelections;
    final full = max != null && selected.length >= max;
    return OptionCard(
      title: option,
      multiple: true,
      checked: checked,
      onTap: !enabled || (!checked && full)
          ? null
          : () => onChanged([
              for (final item in selected)
                if (item != option) item,
              if (!checked) option,
            ]),
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final isLong = question.type == QuestionType.long;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: Gap.s200,
      children: [
        KText(
          '$number / $total · ${question.title}',
          header: true,
          style: KitText.body.strong.on(c.glyph),
        ),
        if (question.type == QuestionType.multiple)
          Text(
            question.maxSelections == null
                ? '복수 선택 가능'
                : '최대 ${question.maxSelections}개까지 선택 가능',
            style: KitText.footnote.on(c.glyphSecondary),
          ),
        const SizedBox.shrink(),
        if (question.type.hasChoices)
          for (final option in question.options) _option(option)
        else
          KitInput(
            initialValue: value is String ? value! as String : '',
            semanticLabel: question.title,
            maxLength: question.maxLength,
            lines: isLong ? 5 : 1,
            showCount: isLong,
            enabled: enabled,
            error: error != null,
            placeholder:
                question.placeholder ?? (isLong ? '자유롭게 적어 주세요' : '답을 적어 주세요'),
            onChanged: onChanged,
          ),
        if (error case final error?)
          Semantics(
            liveRegion: true,
            child: Text(error, style: KitText.footnote.on(c.onNegativeSoft)),
          ),
      ],
    );
  }
}
