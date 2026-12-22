import 'package:material_ui/material_ui.dart';

import '../../kit/kit.dart';
import 'policy.dart';

/// 이용약관, 개인정보처리방침
class PolicyPage extends StatelessWidget {
  const PolicyPage(this.document, {super.key});

  final PolicyDocument document;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final text = KitText.callout.weak
        .copyWith(height: 24 / 14)
        .on(c.glyphSecondary);
    return SubPage(
      title: document.title,
      plain: true,
      body: PageBody(
        spacing: Gap.s700,
        padding: const EdgeInsets.fromLTRB(20, 24, 20, 48),
        children: [
          for (final article in document.articles)
            Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: Gap.s200,
              children: [
                KText(
                  article.title,
                  header: true,
                  style: KitText.body.strong.on(c.glyph),
                ),
                for (final (index, item) in article.items.indexed)
                  if (article.numbered.contains(index))
                    for (final (i, line) in item.indexed)
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          SizedBox(
                            width: 24,
                            child: Text('${i + 1}.', style: text),
                          ),
                          Expanded(child: KText(line, style: text)),
                        ],
                      )
                  else
                    KText(item.single, style: text),
              ],
            ),
        ],
      ),
    );
  }
}
