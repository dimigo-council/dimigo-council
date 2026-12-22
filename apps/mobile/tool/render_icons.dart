// 학생회 심볼로 앱 아이콘을 만든다: flutter test tool/render_icons.dart
import 'dart:convert';
import 'dart:io';
import 'dart:ui';

import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';

/// [fill]: 아이콘에서 심볼이 차지하는 비율. [background]가 없으면 투명하다.
Future<void> _render(
  PictureInfo symbol,
  String path,
  int size, {
  double fill = 0.6,
  Color? background = const Color(0xFFFFFFFF),
}) async {
  final recorder = PictureRecorder();
  final canvas = Canvas(recorder);
  if (background != null) canvas.drawColor(background, BlendMode.src);
  final scale = size * fill / symbol.size.width;
  canvas
    ..translate(size * (1 - fill) / 2, size * (1 - fill) / 2)
    ..scale(scale)
    ..drawPicture(symbol.picture);
  final image = await recorder.endRecording().toImage(size, size);
  final png = await image.toByteData(format: ImageByteFormat.png);
  final file = File(path)..createSync(recursive: true);
  file.writeAsBytesSync(png!.buffer.asUint8List());
}

void main() => testWidgets('앱 아이콘', (tester) async {
  await tester.runAsync(() async {
    final symbol = await vg.loadPicture(
      SvgStringLoader(
        File('assets/brand/symbol-council-color-48.svg').readAsStringSync(),
      ),
      null,
    );
    const res = 'android/app/src/main/res';
    const densities = {
      'mdpi': 1.0,
      'hdpi': 1.5,
      'xhdpi': 2.0,
      'xxhdpi': 3.0,
      'xxxhdpi': 4.0,
    };
    for (final MapEntry(key: name, value: ratio) in densities.entries) {
      final dir = '$res/mipmap-$name';
      await _render(symbol, '$dir/ic_launcher.png', (48 * ratio).round());
      // 어댑티브 아이콘은 108dp 가운데 66dp만 늘 보인다.
      await _render(
        symbol,
        '$dir/ic_launcher_foreground.png',
        (108 * ratio).round(),
        fill: 0.42,
        background: null,
      );
    }
    const ios = 'ios/Runner/Assets.xcassets/AppIcon.appiconset';
    final contents = jsonDecode(File('$ios/Contents.json').readAsStringSync());
    for (final entry in (contents as Map)['images'] as List) {
      final {
        'size': String size,
        'scale': String scale,
        'filename': String name,
      } = entry as Map;
      await _render(
        symbol,
        '$ios/$name',
        (double.parse(size.split('x')[0]) * int.parse(scale[0])).round(),
      );
    }
    for (final size in const [192, 512]) {
      await _render(symbol, 'web/icons/Icon-$size.png', size);
      await _render(
        symbol,
        'web/icons/Icon-maskable-$size.png',
        size,
        fill: 0.5,
      );
    }
    await _render(symbol, 'web/favicon.png', 32, fill: 1, background: null);
  });
});
