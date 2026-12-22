import 'dart:async';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/services.dart';
import '../features/surveys/surveys_api.dart' show forgetSurveyDrafts;
import '../kit/kit.dart';

typedef _Tab = ({String label, String icon, String activeIcon});

const _Tab _home = (
  label: '홈',
  icon: KitIcons.home,
  activeIcon: KitIcons.homeFill,
);
const _Tab _activities = (
  label: '활동',
  icon: KitIcons.campaign,
  activeIcon: KitIcons.campaignFill,
);
const _Tab _tasks = (
  label: '업무',
  icon: KitIcons.assignment,
  activeIcon: KitIcons.assignmentFill,
);
const _Tab _surveys = (
  label: '설문',
  icon: KitIcons.article,
  activeIcon: KitIcons.articleFill,
);
const _Tab _inquiries = (
  label: '질문과 건의',
  icon: KitIcons.forum,
  activeIcon: KitIcons.forumFill,
);
const _Tab _records = (
  label: '활동 기록',
  icon: KitIcons.folder,
  activeIcon: KitIcons.folderFill,
);

/// 학생 화면과 학생회 화면의 틀: 위 로고 줄과 아래 탭
class AppShell extends StatelessWidget {
  const AppShell({super.key, required this.shell, required this.council});

  final StatefulNavigationShell shell;
  final bool council;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: BrandBar(
      council: council,
      action: KitIconButton(
        KitIcons.person,
        label: '내 메뉴',
        onTap: () => unawaited(_showMenu(context, council)),
      ),
    ),
    body: shell,
    bottomNavigationBar: _BottomTabs(
      tabs: council
          ? const [_home, _activities, _tasks, _surveys, _inquiries]
          : const [_home, _activities, _surveys, _inquiries, _records],
      index: shell.currentIndex,
      onTap: (index) => shell.goBranch(
        index,
        // 이미 보고 있는 탭을 누르면 처음 상태로 돌아간다.
        initialLocation: index == shell.currentIndex,
      ),
    ),
  );
}

/// 위쪽 로고 줄
class BrandBar extends StatelessWidget implements PreferredSizeWidget {
  const BrandBar({super.key, this.council = false, required this.action});

  final bool council;
  final Widget action;

  @override
  Size get preferredSize => const Size.fromHeight(56);

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return AppBar(
      toolbarHeight: 56,
      backgroundColor: c.background,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      automaticallyImplyLeading: false,
      titleSpacing: 16,
      title: MediaQuery.withClampedTextScaling(
        maxScaleFactor: 1.2,
        child: Row(
          spacing: Gap.s200,
          children: [
            const ExcludeSemantics(child: CouncilSymbol(size: 28)),
            Flexible(
              child: Text(
                '디미고 학생회',
                overflow: TextOverflow.ellipsis,
                style: KitText.body.strong.on(c.glyph),
              ),
            ),
            if (council) const KitBadge('학생회 화면', tone: BadgeTone.accent),
          ],
        ),
      ),
      actions: [action, const SizedBox(width: 6)],
      shape: Border(bottom: BorderSide(color: c.outline)),
    );
  }
}

class _BottomTabs extends StatelessWidget {
  const _BottomTabs({
    required this.tabs,
    required this.index,
    required this.onTap,
  });

  final List<_Tab> tabs;
  final int index;
  final ValueChanged<int> onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Container(
      decoration: BoxDecoration(
        color: c.background,
        border: Border(top: BorderSide(color: c.outline)),
      ),
      padding: EdgeInsets.only(bottom: MediaQuery.paddingOf(context).bottom),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (final (i, tab) in tabs.indexed)
            Expanded(
              child: Pressable(
                selected: i == index,
                radius: BorderRadius.zero,
                onTap: () => onTap(i),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: 60),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    mainAxisSize: MainAxisSize.min,
                    spacing: 2,
                    children: [
                      KitIcon(
                        i == index ? tab.activeIcon : tab.icon,
                        color: i == index ? KitColors.accent : c.glyphSecondary,
                      ),
                      // 큰 글씨 설정에서도 탭 다섯 개가 한 줄에 들어가게 한다.
                      MediaQuery.withClampedTextScaling(
                        maxScaleFactor: 1.2,
                        child: Text(
                          tab.label,
                          maxLines: 1,
                          softWrap: false,
                          overflow: TextOverflow.fade,
                          style: i == index
                              ? KitText.caption.strong.on(c.onAccentSoft)
                              : KitText.caption.on(c.glyphSecondary),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

const _sites = {
  '한국디지털미디어고등학교': 'https://www.dimigo.hs.kr',
  '디미고인': 'https://dimigo.in',
  '디미위키': 'https://dimigo.wiki',
};

/// 내 메뉴: 프로필, 화면 바꾸기, 약관, 관련 사이트, 로그아웃 (웹의 프로필 메뉴와 푸터)
Future<void> _showMenu(BuildContext context, bool council) {
  void open(BuildContext sheet, VoidCallback action) {
    Navigator.pop(sheet);
    action();
  }

  return showKitSheet<void>(
    context,
    title: '내 메뉴',
    builder: (sheet) => ListenableBuilder(
      listenable: session,
      builder: (sheet, _) {
        final me = session.current;
        if (me == null) return const SizedBox.shrink();
        final c = sheet.colors;
        return ListView(
          shrinkWrap: true,
          padding: const EdgeInsets.fromLTRB(12, 4, 12, 16),
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(8, 0, 8, 16),
              child: Row(
                spacing: Gap.s300,
                children: [
                  const PersonAvatar(size: 48),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(me.name, style: KitText.body.strong.on(c.glyph)),
                        KText(
                          me.isCouncil
                              ? '${me.affiliation} · ${me.councilRole}'
                              : me.affiliation,
                          style: KitText.footnote.on(c.glyphSecondary),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            if (council)
              _MenuRow(
                '활동 기록',
                icon: KitIcons.folder,
                onTap: () => open(sheet, () => context.push('/work/records')),
              ),
            if (me.isAdmin || council)
              _MenuRow(
                '구성원·권한',
                icon: KitIcons.groups,
                onTap: () => open(sheet, () => context.push('/work/members')),
              ),
            if (me.isCouncil)
              _MenuRow(
                council ? '학생 화면으로' : '학생회 화면으로',
                icon: council ? KitIcons.person : KitIcons.school,
                onTap: () =>
                    open(sheet, () => context.go(council ? '/' : '/work')),
              ),
            _MenuRow(
              '이용약관',
              icon: KitIcons.article,
              onTap: () => open(sheet, () => context.push('/terms')),
            ),
            _MenuRow(
              '개인정보처리방침',
              icon: KitIcons.shield,
              onTap: () => open(sheet, () => context.push('/privacy')),
            ),
            for (final MapEntry(key: label, value: url) in _sites.entries)
              _MenuRow(
                label,
                icon: KitIcons.link,
                onTap: () => unawaited(
                  launchUrl(
                    Uri.parse(url),
                    mode: LaunchMode.externalApplication,
                  ),
                ),
              ),
            _MenuRow(
              '로그아웃',
              icon: KitIcons.logout,
              onTap: () => open(sheet, () {
                forgetSurveyDrafts();
                unawaited(session.logout());
              }),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(8, 16, 8, 0),
              child: KText(
                '한국디지털미디어고등학교 25대 학생자치회\n제작: 조원(24HD)\n'
                '© 2026. Korea Digital Media High School Student Council. All rights reserved.',
                style: KitText.caption.weak.on(c.glyphSecondary),
              ),
            ),
          ],
        );
      },
    ),
  );
}

class _MenuRow extends StatelessWidget {
  const _MenuRow(this.label, {required this.icon, required this.onTap});

  final String label;
  final String icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Pressable(
    onTap: onTap,
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 12),
      child: Row(
        spacing: Gap.s300,
        children: [
          KitIcon(icon, size: 20, color: context.colors.glyphSecondary),
          Expanded(
            child: Text(label, style: KitText.body.on(context.colors.glyph)),
          ),
        ],
      ),
    ),
  );
}
