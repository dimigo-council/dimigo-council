import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../core/format.dart';
import '../../kit/kit.dart';
import '../activities/activities_api.dart';
import '../activities/activity_widgets.dart';
import 'surveys_api.dart';

/// 설문 만들기 (학생회). 게시한 설문은 보기만 한다.
class SurveyEditPage extends StatelessWidget {
  const SurveyEditPage({super.key, required this.id});

  final int id;

  Future<(Survey, List<Activity>)> _load() async {
    final survey = await getSurvey(id);
    return (survey, await listActivities());
  }

  @override
  Widget build(BuildContext context) => SubPage(
    title: '설문 만들기',
    body: AsyncView(
      load: _load,
      builder: (context, data) => _SurveyEditor(data.$1, data.$2),
    ),
  );
}

/// 형식을 바꿔도 질문은 두고, 선택지는 단일·복수 선택 사이에서만 이어 쓴다.
Question changeType(Question question, QuestionType type) => Question(
  id: question.id,
  type: type,
  title: question.title,
  required: question.required,
  options: !type.hasChoices
      ? const []
      : question.type.hasChoices
      ? question.options
      : const ['', ''],
  maxLength: type == QuestionType.short ? 100 : 1000,
);

/// 게시하기 전에 채워야 하는 것. 비어 있으면 게시할 수 있다.
List<String> publishProblems(SurveyDraft draft) {
  final opens = draft.opensAt;
  final closes = draft.closesAt;
  return [
    if (draft.title.trim().isEmpty) '설문 제목을 적어 주세요.',
    if (draft.activityId == null) '연결할 활동을 선택해야 설문을 게시할 수 있어요.',
    if (opens == null || closes == null || !opens.isBefore(closes))
      '시작일과 마감일을 확인해 주세요.',
    if (draft.questions.any(
      (question) =>
          question.title.trim().isEmpty ||
          (question.type.hasChoices &&
              (question.options.length < 2 ||
                  question.options.any((option) => option.trim().isEmpty))),
    ))
      '질문과 옵션을 모두 적어 주세요.',
  ];
}

class _SurveyEditor extends StatefulWidget {
  const _SurveyEditor(this.survey, this.activities);

  final Survey survey;
  final List<Activity> activities;

  @override
  State<_SurveyEditor> createState() => _SurveyEditorState();
}

class _SurveyEditorState extends State<_SurveyEditor> {
  late final _survey = widget.survey;
  late final bool _readOnly = _survey.stage != 'draft';
  late String _title = _survey.title;
  late String _intro = _survey.intro;
  late int? _activityId = _survey.activity?.id;
  late DateTime? _opensOn = _survey.opensAt;
  late DateTime? _closesOn = _survey.deadline;
  late bool _collectsClass = _survey.collectsClass;
  late List<int> _grades = gradesOf(_survey.audience);
  late List<Question> _questions = [..._survey.questions];

  bool _busy = false;
  List<String> _problems = const [];

  SurveyDraft get _draft => SurveyDraft(
    title: _title,
    intro: _intro,
    collectsClass: _collectsClass,
    grades: _grades,
    activityId: _activityId,
    opensOn: _opensOn,
    closesOn: _closesOn,
    questions: _questions,
  );

  /// 끝까지 성공하면 true. 서버가 돌려준 이유(게시 조건 등)는 그대로 보여준다.
  Future<bool> _run(Future<void> Function() action, String fallback) async {
    setState(() {
      _busy = true;
      _problems = const [];
    });
    try {
      await action();
      return mounted;
    } on Exception catch (caught) {
      if (mounted) {
        setState(() => _problems = errorMessage(caught, fallback).split('\n'));
      }
      return false;
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _save() async {
    final saved = await _run(
      () => saveSurveyDraft(_survey.id, _draft),
      '저장하지 못했어요. 잠시 후 다시 시도해 주세요.',
    );
    if (saved && mounted) showToast(context, '저장했어요.');
  }

  Future<void> _publish() async {
    final problems = publishProblems(_draft);
    setState(() => _problems = problems);
    if (problems.isNotEmpty) return;
    final ok = await showConfirm(
      context,
      title: '설문을 게시할까요?',
      message: '게시한 설문은 고칠 수 없어요. 시작일이 오늘 이후면 그날 공개돼요.',
      confirm: '게시',
    );
    if (!ok || !mounted) return;
    final done = await _run(() async {
      await saveSurveyDraft(_survey.id, _draft);
      await publishSurvey(_survey.id);
    }, '게시하지 못했어요. 잠시 후 다시 시도해 주세요.');
    if (!done || !mounted) return;
    showToast(context, '설문을 게시했어요.');
    context.canPop() ? context.pop() : context.go('/work/surveys');
  }

  void _addQuestion() {
    final last = _questions
        .map((item) => int.tryParse(item.id.replaceAll(RegExp(r'\D'), '')) ?? 0)
        .fold(0, (a, b) => a > b ? a : b);
    setState(
      () => _questions = [
        ..._questions,
        Question(
          id: 'q${last + 1}',
          type: QuestionType.single,
          required: true,
          options: const ['', ''],
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) => PageBody(
    bottom: _readOnly
        ? [
            KitButton(
              '결과 보기',
              size: ButtonSize.large,
              tone: ButtonTone.accent,
              solid: true,
              expand: true,
              onTap: () => open(context, '/work/surveys/${_survey.id}/results'),
            ),
          ]
        : [
            KitButton(
              '임시 저장',
              size: ButtonSize.large,
              expand: true,
              onTap: _busy ? null : _save,
            ),
            KitButton(
              '설문 게시',
              size: ButtonSize.large,
              tone: ButtonTone.accent,
              solid: true,
              expand: true,
              onTap: _busy ? null : _publish,
            ),
          ],
    children: [
      if (_readOnly) const KitBanner('게시한 설문은 고칠 수 없어요.'),
      KitCard(
        title: '설문 내용',
        spacing: Gap.s550,
        children: [
          Field(
            label: '설문 제목',
            child: KitInput(
              initialValue: _title,
              semanticLabel: '설문 제목',
              placeholder: '설문 제목을 적어 주세요',
              maxLength: 60,
              enabled: !_readOnly,
              onChanged: (value) => _title = value,
            ),
          ),
          Field(
            label: '설명',
            child: KitInput(
              initialValue: _intro,
              semanticLabel: '설명',
              placeholder: '설문을 왜 하는지 적어 주세요',
              maxLength: 200,
              lines: 2,
              enabled: !_readOnly,
              onChanged: (value) => _intro = value,
            ),
          ),
          SelectField<int?>(
            label: '연결 활동',
            hint: '연결할 활동을 선택해야 설문을 게시할 수 있어요.',
            enabled: !_readOnly,
            items: {
              null: '활동을 골라 주세요',
              for (final item in widget.activities)
                item.id: '활동 ${activityNo(item.id)} · ${item.title}',
            },
            value: _activityId,
            onChanged: (value) => setState(() => _activityId = value),
          ),
        ],
      ),
      for (final (index, question) in _questions.indexed)
        _QuestionEditor(
          key: ValueKey(question.id),
          question: question,
          number: index + 1,
          enabled: !_readOnly,
          onChanged: (next) => setState(
            () => _questions = [
              for (final item in _questions) item.id == next.id ? next : item,
            ],
          ),
          onDelete: _questions.length > 1
              ? () => setState(
                  () => _questions = [
                    for (final item in _questions)
                      if (item.id != question.id) item,
                  ],
                )
              : null,
        ),
      if (!_readOnly)
        KitButton(
          '문항 추가',
          icon: KitIcons.add,
          expand: true,
          onTap: _addQuestion,
        ),
      KitCard(
        title: '설문 설정',
        spacing: Gap.s550,
        children: [
          DateField(
            label: '시작일',
            value: _opensOn,
            enabled: !_readOnly,
            onChanged: (value) => setState(() => _opensOn = value),
          ),
          DateField(
            label: '마감일',
            value: _closesOn,
            first: _opensOn,
            enabled: !_readOnly,
            onChanged: (value) => setState(() => _closesOn = value),
          ),
          Field(
            label: '학년/반 수집 여부',
            child: Column(
              spacing: Gap.s200,
              children: [
                OptionCard(
                  title: '학년/반 비수집',
                  checked: !_collectsClass,
                  onTap: _readOnly
                      ? null
                      : () => setState(() {
                          _collectsClass = false;
                          _grades = const [1, 2, 3];
                        }),
                ),
                OptionCard(
                  title: '학년/반 수집',
                  description: '회원가입 때 학년·반을 입력한 학생만 응답할 수 있어요.',
                  checked: _collectsClass,
                  onTap: _readOnly
                      ? null
                      : () => setState(() => _collectsClass = true),
                ),
              ],
            ),
          ),
          if (_collectsClass)
            Field(
              label: '응답 학년',
              hint: '선택한 학년의 학생만 응답할 수 있어요.',
              child: Wrap(
                spacing: Gap.s200,
                children: [
                  for (final grade in const [1, 2, 3])
                    KitChip(
                      '$grade학년',
                      selected: _grades.contains(grade),
                      onTap:
                          _readOnly ||
                              (_grades.length == 1 && _grades.first == grade)
                          ? null
                          : () => setState(
                              () => _grades = [
                                for (final item in const [1, 2, 3])
                                  if (_grades.contains(item) != (item == grade))
                                    item,
                              ],
                            ),
                    ),
                ],
              ),
            ),
        ],
      ),
      if (_problems.isNotEmpty)
        KitBanner(_problems.join('\n'), tone: BannerTone.negative),
    ],
  );
}

class _QuestionEditor extends StatelessWidget {
  const _QuestionEditor({
    super.key,
    required this.question,
    required this.number,
    required this.enabled,
    required this.onChanged,
    required this.onDelete,
  });

  final Question question;
  final int number;
  final bool enabled;
  final ValueChanged<Question> onChanged;
  final VoidCallback? onDelete;

  Question _with({String? title, List<String>? options}) => Question(
    id: question.id,
    type: question.type,
    title: title ?? question.title,
    required: question.required,
    options: options ?? question.options,
    maxSelections: question.maxSelections,
    maxLength: question.maxLength,
    placeholder: question.placeholder,
  );

  @override
  Widget build(BuildContext context) {
    final options = question.options;
    return KitCard(
      title: '문항 $number',
      smallTitle: true,
      aside: enabled
          ? ChipSelect(
              title: '문항 $number 형식',
              items: {for (final type in QuestionType.values) type: type.label},
              value: question.type,
              onChanged: (type) => onChanged(changeType(question, type)),
            )
          : AsideText(question.type.label),
      children: [
        KitInput(
          initialValue: question.title,
          semanticLabel: '문항 $number 질문',
          placeholder: '질문을 적어 주세요',
          maxLength: 100,
          enabled: enabled,
          onChanged: (value) => onChanged(_with(title: value)),
        ),
        if (question.type.hasChoices)
          // 옵션을 지우면 입력칸을 남은 값으로 다시 만든다.
          for (final (index, option) in options.indexed)
            Row(
              key: ValueKey((options.length, index)),
              spacing: Gap.s200,
              children: [
                if (question.type == QuestionType.single)
                  const RadioMark(checked: false)
                else
                  const CheckMark(checked: false),
                Expanded(
                  child: KitInput(
                    initialValue: option,
                    semanticLabel: '문항 $number 옵션 ${index + 1}',
                    placeholder: '옵션 ${index + 1}',
                    maxLength: 60,
                    enabled: enabled,
                    onChanged: (value) => onChanged(
                      _with(options: [...options]..[index] = value),
                    ),
                  ),
                ),
                if (enabled && options.length > 2)
                  KitIconButton(
                    KitIcons.close,
                    size: 18,
                    label: '문항 $number 옵션 ${index + 1} 삭제',
                    onTap: () => onChanged(
                      _with(options: [...options]..removeAt(index)),
                    ),
                  ),
              ],
            )
        else
          NoteText(
            question.type == QuestionType.short
                ? '응답자가 짧게 답변합니다'
                : '응답자가 자유롭게 답변합니다',
          ),
        if (enabled)
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              if (question.type.hasChoices)
                KitButton(
                  '옵션 추가',
                  size: ButtonSize.small,
                  onTap: () => onChanged(_with(options: [...options, ''])),
                )
              else
                const SizedBox.shrink(),
              if (onDelete != null)
                KitTextButton(
                  '문항 삭제',
                  small: true,
                  tone: ButtonTone.negative,
                  onTap: onDelete,
                ),
            ],
          ),
      ],
    );
  }
}
