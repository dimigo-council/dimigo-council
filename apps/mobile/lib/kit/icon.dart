import 'package:flutter_svg/flutter_svg.dart';
import 'package:material_ui/material_ui.dart';

import 'tokens.dart';

export 'icons.g.dart';

/// DIMI UI KIT "Icon". [path]는 KitIcons의 24×24 path다. 색을 주지 않으면 글자색을 따른다.
class KitIcon extends StatelessWidget {
  const KitIcon(this.path, {super.key, this.size = 24, this.color, this.label});

  final String path;
  final double size;
  final Color? color;

  /// 스크린 리더용 이름. 없으면 장식으로 보고 읽지 않는다.
  final String? label;

  @override
  Widget build(BuildContext context) {
    final tint =
        color ??
        DefaultTextStyle.of(context).style.color ??
        context.colors.glyph;
    return SvgPicture.string(
      '<svg viewBox="0 0 24 24"><path d="$path"/></svg>',
      width: size,
      height: size,
      colorFilter: ColorFilter.mode(tint, BlendMode.srcIn),
      semanticsLabel: label,
      excludeFromSemantics: label == null,
    );
  }
}

/// 학생회 심볼
class CouncilSymbol extends StatelessWidget {
  const CouncilSymbol({super.key, this.size = 48});

  final double size;

  @override
  Widget build(BuildContext context) => SvgPicture.asset(
    'assets/brand/symbol-council-color-48.svg',
    width: size,
    height: size,
    semanticsLabel: '디미고 학생회',
  );
}
