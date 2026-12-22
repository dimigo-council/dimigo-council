import 'dart:async';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../core/api_error.dart';
import '../core/services.dart';
import 'button.dart';
import 'icon.dart';
import 'text.dart';
import 'tokens.dart';

const pagePadding = EdgeInsets.fromLTRB(16, 16, 16, 40);

/// 데이터를 불러와 보여준다. 당기면 새로고침하고, 앱에서 무언가 바꾸면 스스로 다시 불러온다.
/// 가려진 화면은 다시 보일 때 불러온다.
class AsyncView<T> extends StatefulWidget {
  const AsyncView({super.key, required this.load, required this.builder});

  final Future<T> Function() load;

  /// 스크롤되는 화면을 돌려준다.
  final Widget Function(BuildContext context, T data) builder;

  @override
  State<AsyncView<T>> createState() => _AsyncViewState<T>();
}

class _AsyncViewState<T> extends State<AsyncView<T>> {
  (T,)? _data;
  Object? _error;
  bool _stale = false;
  int _request = 0;

  @override
  void initState() {
    super.initState();
    api.mutations.addListener(_onMutation);
    unawaited(_load());
  }

  @override
  void dispose() {
    api.mutations.removeListener(_onMutation);
    super.dispose();
  }

  void _onMutation() {
    if (!mounted) return;
    if (TickerMode.valuesOf(context).enabled) {
      unawaited(_load());
    } else {
      _stale = true;
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (TickerMode.valuesOf(context).enabled && _stale) {
      _stale = false;
      unawaited(_load());
    }
  }

  Future<void> _load() async {
    final request = ++_request;
    try {
      final data = await widget.load();
      // 늦게 온 옛 응답이 새 응답을 덮지 않게 한다.
      if (!mounted || request != _request) return;
      setState(() {
        _data = (data,);
        _error = null;
      });
    } on Object catch (error) {
      if (!mounted || request != _request) return;
      setState(() => _error = error);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_data case (final data,)) {
      return RefreshIndicator(
        color: KitColors.accent,
        backgroundColor: context.colors.background,
        onRefresh: () async {
          await _load();
          final error = _error;
          if (error == null || !context.mounted) return;
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(errorMessage(error, '새로고침하지 못했어요.'))),
          );
        },
        child: widget.builder(context, data),
      );
    }
    if (_error case final error?) {
      return ErrorView(
        error: error,
        onRetry: () {
          setState(() => _error = null);
          unawaited(_load());
        },
      );
    }
    return const Center(
      child: CircularProgressIndicator(
        color: KitColors.accent,
        strokeWidth: 3,
        semanticsLabel: '불러오는 중',
      ),
    );
  }
}

const _retryText = '잠시 후 다시 시도해 주세요. 계속 안 되면 IT부에 알려 주세요.';

/// 화면을 불러오지 못했을 때
class ErrorView extends StatelessWidget {
  const ErrorView({
    super.key,
    required this.error,
    this.onRetry,
    this.retryLabel = '다시 시도',
  });

  final Object error;
  final VoidCallback? onRetry;
  final String retryLabel;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final (title, message) = switch (error) {
      NotFoundException() => ('찾을 수 없는 화면', '$error'),
      ApiException(status: 404) => ('찾을 수 없는 화면', '주소가 바뀌었거나 없는 화면입니다.'),
      ApiException(status: 403) => (
        '볼 수 없는 화면',
        errorMessage(error, '이 화면을 볼 권한이 없어요.'),
      ),
      _ => ('화면을 불러오지 못했습니다', errorMessage(error, _retryText)),
    };
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(
          spacing: Gap.s300,
          children: [
            KitIcon(KitIcons.report, size: 40, color: c.glyphTertiary),
            KText(
              title,
              header: true,
              textAlign: TextAlign.center,
              style: KitText.headline.strong.on(c.glyph),
            ),
            KText(
              message,
              textAlign: TextAlign.center,
              style: KitText.callout.weak.on(c.glyphSecondary),
            ),
            if (onRetry != null)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: KitButton(retryLabel, onTap: onRetry),
              ),
          ],
        ),
      ),
    );
  }
}

/// 뒤로 가기와 제목이 있는 화면 (상세, 작성, 약관)
class SubPage extends StatelessWidget {
  const SubPage({
    super.key,
    required this.title,
    required this.body,
    this.actions = const [],
    this.plain = false,
  });

  final String title;
  final Widget body;
  final List<Widget> actions;

  /// 카드 없이 흰 바탕에 바로 쓰는 화면 (로그인, 작성)
  final bool plain;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Scaffold(
      backgroundColor: plain ? c.background : null,
      appBar: AppBar(
        backgroundColor: c.background,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        toolbarHeight: 52,
        titleSpacing: 0,
        centerTitle: true,
        automaticallyImplyLeading: false,
        leading: Navigator.canPop(context)
            ? KitIconButton(
                KitIcons.arrowBackIos,
                label: '뒤로',
                size: 20,
                onTap: () => Navigator.maybePop(context),
              )
            : KitIconButton(
                KitIcons.home,
                label: '홈으로',
                onTap: () => context.go('/'),
              ),
        title: Text(title, style: KitText.body.strong.on(c.glyph)),
        actions: [...actions, const SizedBox(width: 4)],
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: ColoredBox(
            color: c.outline,
            child: const SizedBox(height: 1, width: double.infinity),
          ),
        ),
      ),
      body: SafeArea(top: false, bottom: false, child: body),
    );
  }
}

/// 스크롤되는 내용과 아래에 붙는 버튼 줄 (kit Mobile 예시의 Bottom Bar)
class PageBody extends StatelessWidget {
  const PageBody({
    super.key,
    required this.children,
    this.bottom = const [],
    this.spacing = Gap.s400,
    this.padding = pagePadding,
    this.controller,
  });

  final List<Widget> children;

  /// 나란히 놓이는 버튼. 비어 있으면 줄을 그리지 않는다.
  final List<Widget> bottom;
  final double spacing;
  final EdgeInsets padding;
  final ScrollController? controller;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final safe = MediaQuery.paddingOf(context).bottom;
    return Column(
      children: [
        Expanded(
          child: SingleChildScrollView(
            controller: controller,
            physics: const AlwaysScrollableScrollPhysics(),
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            padding:
                padding + EdgeInsets.only(bottom: bottom.isEmpty ? safe : 0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: spacing,
              children: children,
            ),
          ),
        ),
        if (bottom.isNotEmpty)
          Container(
            padding: EdgeInsets.fromLTRB(16, 12, 16, 12 + safe),
            decoration: BoxDecoration(
              color: c.background,
              border: Border(top: BorderSide(color: c.outline)),
            ),
            child: Row(
              spacing: Gap.s200,
              children: [for (final button in bottom) Expanded(child: button)],
            ),
          ),
      ],
    );
  }
}

/// 탭 화면 맨 위의 큰 제목과 오른쪽 버튼
class PageHeading extends StatelessWidget {
  const PageHeading(this.title, {super.key, this.actions = const []});

  final String title;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) => ConstrainedBox(
    constraints: const BoxConstraints(minHeight: 44),
    child: Row(
      spacing: Gap.s200,
      children: [
        Expanded(
          child: KText(
            title,
            header: true,
            style: KitText.title.strong.on(context.colors.glyph),
          ),
        ),
        ...actions,
      ],
    ),
  );
}
