import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../kit/kit.dart';
import 'activities_api.dart';

/// 추진 이력 추가
class HistoryFormPage extends StatefulWidget {
  const HistoryFormPage({super.key, required this.activityId});

  final int activityId;

  @override
  State<HistoryFormPage> createState() => _HistoryFormPageState();
}

class _HistoryFormPageState extends State<HistoryFormPage> with ActionState {
  String _kind = '회의';
  DateTime _date = DateTime.now();
  String _title = '';
  String _body = '';

  Future<void> _submit() async {
    final done = await run(
      () => addHistory(
        widget.activityId,
        kind: _kind,
        date: _date,
        title: _title,
        body: _body,
      ),
      fallback: '이력을 추가하지 못했어요.',
    );
    if (done && mounted) context.pop();
  }

  @override
  Widget build(BuildContext context) => SubPage(
    title: '이력 추가',
    plain: true,
    body: PageBody(
      spacing: Gap.s550,
      bottom: [
        KitButton(
          '이력 추가',
          size: ButtonSize.large,
          tone: ButtonTone.accent,
          solid: true,
          expand: true,
          onTap: _title.trim().isEmpty || busy ? null : _submit,
        ),
      ],
      children: [
        Field(
          label: '유형',
          child: FilterChips(
            items: {for (final kind in historyKinds) kind: kind},
            value: _kind,
            onChanged: (value) => setState(() => _kind = value),
          ),
        ),
        DateField(
          label: '날짜',
          value: _date,
          onChanged: (value) => setState(() => _date = value),
        ),
        Field(
          label: '제목',
          child: KitInput(
            semanticLabel: '제목',
            maxLength: 60,
            onChanged: (value) => setState(() => _title = value),
          ),
        ),
        Field(
          label: '설명',
          optional: true,
          child: KitInput(
            semanticLabel: '설명',
            maxLength: 200,
            lines: 3,
            onChanged: (value) => _body = value,
          ),
        ),
        if (error case final error?)
          KitBanner(error, tone: BannerTone.negative),
      ],
    ),
  );
}
