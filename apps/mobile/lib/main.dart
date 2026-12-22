import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_web_plugins/url_strategy.dart';
import 'package:material_ui/material_ui.dart';

import 'app/app.dart';
import 'core/config.dart';
import 'core/services.dart';
import 'demo/demo_backend.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  usePathUrlStrategy();
  LicenseRegistry.addLicense(() async* {
    yield LicenseEntryWithLineBreaks([
      'Pretendard',
    ], await rootBundle.loadString('assets/fonts/LICENSE.txt'));
  });
  configureServices(backend: AppConfig.demo ? DemoBackend() : null);
  runApp(const CouncilApp());
}
