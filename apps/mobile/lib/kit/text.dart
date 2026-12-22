import 'package:material_ui/material_ui.dart';

final _joinable = RegExp(
  r'(?<=[가-힣ㄱ-ㆎ\w)’”])(?=[가-힣ㄱ-ㆎ.,!?%)’”요])',
  unicode: true,
);

/// 한국어를 어절 단위로 줄바꿈하도록 글자 사이에 폭 없는 붙임표(U+2060)를 넣는다.
String keepAll(String text) => text.replaceAll(_joinable, '\u2060');

/// 어절 단위로 줄바꿈하는 글자. 웹의 word-break: keep-all과 같다.
class KText extends StatelessWidget {
  const KText(
    this.data, {
    super.key,
    required this.style,
    this.maxLines,
    this.textAlign,
    this.header = false,
  });

  final String data;
  final TextStyle style;
  final int? maxLines;
  final TextAlign? textAlign;

  /// 스크린 리더에 제목으로 알린다.
  final bool header;

  @override
  Widget build(BuildContext context) {
    final text = Text(
      keepAll(data),
      semanticsLabel: data,
      style: style,
      maxLines: maxLines,
      textAlign: textAlign,
      overflow: maxLines == null ? null : TextOverflow.ellipsis,
    );
    return header ? Semantics(header: true, child: text) : text;
  }
}
