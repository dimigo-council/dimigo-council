import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../kit/kit.dart';
import '../activities/activity_widgets.dart';
import 'inquiries_api.dart';

const _scopeHint = {
  '학생회만': '학생회만 질의 내용과 처리 결과를 볼 수 있어요.',
  '전체 공개': '전체 공개 시 다른 학생들도 질의 내용과 처리 결과를 볼 수 있어요.',
};

/// 새 질의 작성
class InquiryNewPage extends StatefulWidget {
  const InquiryNewPage({super.key});

  @override
  State<InquiryNewPage> createState() => _InquiryNewPageState();
}

class _InquiryNewPageState extends State<InquiryNewPage> with ActionState {
  String _title = '';
  String _body = '';
  String _scope = '학생회만';
  bool _anonymous = false;
  String? _titleError;
  String? _bodyError;

  Future<void> _submit() async {
    setState(() {
      _titleError = _title.trim().isEmpty ? '제목을 적어주세요.' : null;
      _bodyError = _body.trim().isEmpty ? '내용을 적어주세요.' : null;
    });
    if (_titleError != null || _bodyError != null) return;
    late int id;
    final done = await run(
      () async => id = await createInquiry(
        title: _title,
        body: _body,
        scope: _scope,
        anonymous: _anonymous,
      ),
      fallback: '보내지 못했습니다. 잠시 후 다시 시도해주세요.',
    );
    if (!done || !mounted) return;
    showToast(context, '질의를 보냈어요.');
    context.pushReplacement('/inquiries/$id');
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return SubPage(
      title: '새 질의 작성',
      plain: true,
      body: PageBody(
        spacing: Gap.s550,
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 32),
        bottom: [
          KitButton(
            '질의 제출하기',
            size: ButtonSize.large,
            tone: ButtonTone.accent,
            solid: true,
            expand: true,
            onTap: busy ? null : _submit,
          ),
        ],
        children: [
          Field(
            label: '제목',
            required: true,
            error: _titleError,
            child: KitInput(
              semanticLabel: '제목',
              maxLength: 60,
              error: _titleError != null,
              onChanged: (value) {
                _title = value;
                if (_titleError != null) setState(() => _titleError = null);
              },
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Field(
                label: '내용',
                required: true,
                error: _bodyError,
                hint: '부적절한 내용 포함 시 실명 파악과 함께 학생부에 이관될 수 있습니다.',
                child: KitInput(
                  semanticLabel: '내용',
                  maxLength: 1000,
                  lines: 7,
                  showCount: true,
                  error: _bodyError != null,
                  onChanged: (value) {
                    _body = value;
                    if (_bodyError != null) setState(() => _bodyError = null);
                  },
                ),
              ),
              KitTextButton(
                '약관 보기',
                small: true,
                tone: ButtonTone.accent,
                onTap: () => open(context, '/terms'),
              ),
            ],
          ),
          Field(
            label: '공개 범위',
            hint: _scopeHint[_scope],
            child: Segmented(
              items: const {'학생회만': '학생회만', '전체 공개': '전체 공개'},
              value: _scope,
              onChanged: (value) => setState(() {
                _scope = value;
                if (value == '학생회만') _anonymous = false;
              }),
            ),
          ),
          // 익명은 전체 공개일 때만 고를 수 있다.
          if (_scope == '전체 공개')
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              decoration: BoxDecoration(
                color: c.fill,
                borderRadius: Corner.m,
                border: Border.all(color: c.outline),
              ),
              child: Row(
                spacing: Gap.s300,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '익명으로 제출',
                          style: KitText.callout.strong.on(c.glyph),
                        ),
                        KText(
                          '학생회 임원에게 작성자가 표시되지 않아요',
                          style: KitText.footnote.weak.on(c.glyphSecondary),
                        ),
                      ],
                    ),
                  ),
                  KitSwitch(
                    label: '익명으로 제출',
                    value: _anonymous,
                    onChanged: (value) => setState(() => _anonymous = value),
                  ),
                ],
              ),
            ),
          if (error case final error?)
            KitBanner(error, tone: BannerTone.negative),
        ],
      ),
    );
  }
}
