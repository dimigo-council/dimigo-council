import 'dart:async';

import 'package:flutter_localizations/flutter_localizations.dart'
    show GlobalWidgetsLocalizations;
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../core/services.dart';
import '../kit/kit.dart';
import 'router.dart';

/// 앱 전체. 저장한 로그인을 되살린 뒤에 화면을 연다.
class CouncilApp extends StatefulWidget {
  const CouncilApp({super.key});

  @override
  State<CouncilApp> createState() => _CouncilAppState();
}

class _CouncilAppState extends State<CouncilApp> {
  GoRouter? _router;
  Object? _error;

  static const _title = '디미고 학생회';
  static const _locale = Locale('ko');
  static final _light = kitTheme(Brightness.light);
  static final _dark = kitTheme(Brightness.dark);
  static const _delegates = [
    ...GlobalMaterialLocalizations.delegates,
    GlobalWidgetsLocalizations.delegate,
  ];

  @override
  void initState() {
    super.initState();
    unawaited(_restore());
  }

  Future<void> _restore() async {
    try {
      await session.restore();
      if (mounted) setState(() => _router = createRouter());
    } on Object catch (error) {
      if (mounted) setState(() => _error = error);
    }
  }

  @override
  void dispose() {
    _router?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_router case final router?) {
      return MaterialApp.router(
        title: _title,
        debugShowCheckedModeBanner: false,
        theme: _light,
        darkTheme: _dark,
        locale: _locale,
        supportedLocales: const [_locale],
        localizationsDelegates: _delegates,
        routerConfig: router,
      );
    }
    return MaterialApp(
      title: _title,
      debugShowCheckedModeBanner: false,
      theme: _light,
      darkTheme: _dark,
      locale: _locale,
      supportedLocales: const [_locale],
      localizationsDelegates: _delegates,
      // Navigator 없이 그린다. 앱 링크로 열렸을 때 그 주소를 라우터가 받게 하기 위해서다.
      builder: (context, _) => Scaffold(
        backgroundColor: context.colors.background,
        body: _error == null
            ? const Center(child: CouncilSymbol(size: 72))
            : ErrorView(
                error: _error!,
                onRetry: () {
                  setState(() => _error = null);
                  unawaited(_restore());
                },
              ),
      ),
    );
  }
}
