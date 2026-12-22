import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../kit/kit.dart';
import '../status.dart';
import 'inquiries_api.dart';

class InquiryStatusBadge extends StatelessWidget {
  const InquiryStatusBadge(this.inquiry, {super.key});

  final Inquiry inquiry;

  @override
  Widget build(BuildContext context) =>
      KitBadge(inquiry.status, tone: inquiryTone(inquiry.status));
}

/// 처리 단계, 질의 원문, 답변
class InquiryThread extends StatelessWidget {
  const InquiryThread(this.inquiry, {super.key});

  final Inquiry inquiry;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    spacing: Gap.s500,
    children: [
      KitStepper(inquiry.steps),
      _Bubble(
        leading: const PersonAvatar(),
        name: inquiry.author ?? '익명',
        at: inquiry.submittedAt,
        body: inquiry.body,
      ),
      if (inquiry.answer case final answer?)
        _Bubble(
          leading: const KitIcon(KitIcons.school),
          name: answer.department,
          at: answer.at,
          body: answer.body,
          tinted: true,
        )
      else if (inquiry.status != '접수')
        const NoteText('답변은 질의한 학생에게만 보여요.'),
    ],
  );
}

class _Bubble extends StatelessWidget {
  const _Bubble({
    required this.leading,
    required this.name,
    required this.at,
    required this.body,
    this.tinted = false,
  });

  final Widget leading;
  final String name;
  final DateTime at;
  final String body;
  final bool tinted;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: tinted ? KitColors.accentSoft : c.fill,
        borderRadius: Corner.l,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: Gap.s300,
        children: [
          leading,
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: Gap.s100,
              children: [
                KText(
                  '$name · ${shortDate(at)}',
                  style: KitText.footnote.on(c.glyphSecondary),
                ),
                KText(body, style: KitText.paragraph.on(c.glyph)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
