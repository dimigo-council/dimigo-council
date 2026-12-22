import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../kit/kit.dart';
import 'member_page.dart';
import 'member_panel.dart';
import 'members_api.dart';

/// 관리자 화면: 구성원의 학생회 권한과 부서, 부서 목록을 관리한다.
class MemberAdmin extends StatefulWidget {
  const MemberAdmin({
    super.key,
    required this.council,
    required this.departments,
  });

  final List<Member> council;
  final List<DepartmentRef> departments;

  @override
  State<MemberAdmin> createState() => _MemberAdminState();
}

class _MemberAdminState extends State<MemberAdmin> {
  bool _people = true;

  @override
  Widget build(BuildContext context) => PageBody(
    children: [
      Segmented(
        items: {
          true: '구성원 ${widget.council.length}',
          false: '부서 ${widget.departments.length}',
        },
        value: _people,
        onChanged: (value) => setState(() => _people = value),
      ),
      if (_people)
        _People(widget.council, widget.departments)
      else
        _Departments(widget.council, widget.departments),
    ],
  );
}

class _People extends StatefulWidget {
  const _People(this.council, this.departments);

  final List<Member> council;
  final List<DepartmentRef> departments;

  @override
  State<_People> createState() => _PeopleState();
}

class _PeopleState extends State<_People> {
  bool _all = false;
  String _query = '';

  /// 전체 사용자는 서버에서 찾는다 (이름·이메일).
  ({List<Member> users, int total})? _found;
  String? _error;
  Timer? _debounce;
  int _request = 0;

  @override
  void didUpdateWidget(_People old) {
    super.didUpdateWidget(old);
    // 권한이나 부서를 바꾸면 찾은 목록도 다시 받는다.
    if (_all && !identical(old.council, widget.council)) unawaited(_search());
  }

  @override
  void dispose() {
    _debounce?.cancel();
    super.dispose();
  }

  Future<void> _search() async {
    final request = ++_request;
    try {
      final found = await searchUsers(_query.trim());
      if (!mounted || request != _request) return;
      setState(() {
        _found = found;
        _error = null;
      });
    } on Exception catch (caught) {
      if (!mounted || request != _request) return;
      setState(() => _error = errorMessage(caught, '사용자를 불러오지 못했어요.'));
    }
  }

  @override
  Widget build(BuildContext context) {
    final keyword = _query.trim().toLowerCase();
    final found = _found;
    final visible = _all
        ? found?.users ?? const <Member>[]
        : widget.council
              .where(
                (user) =>
                    user.name.toLowerCase().contains(keyword) ||
                    user.email.toLowerCase().contains(keyword),
              )
              .toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: Gap.s400,
      children: [
        FilterChips(
          items: const {false: '학생회', true: '전체 사용자'},
          value: _all,
          onChanged: (value) {
            setState(() => _all = value);
            if (value) unawaited(_search());
          },
        ),
        KitInput(
          semanticLabel: '사용자 찾기',
          placeholder: '이름이나 이메일로 찾기',
          leadingIcon: KitIcons.search,
          textInputAction: TextInputAction.search,
          onChanged: (value) {
            setState(() => _query = value);
            _debounce?.cancel();
            if (_all) {
              _debounce = Timer(const Duration(milliseconds: 250), _search);
            }
          },
        ),
        if (_error case final error?)
          KitBanner(error, tone: BannerTone.negative),
        if (visible.isNotEmpty)
          ListCard(
            rows: [
              for (final user in visible)
                PersonRow(
                  user,
                  details: [
                    user.classText,
                    if (user.department case final department?)
                      '${department.name} ${user.position}'
                    else
                      user.email,
                  ],
                  badges: [
                    if (user.isAdmin) const KitBadge('관리자', small: true),
                    if (_all && user.isCouncil)
                      const KitBadge('학생회', small: true, tone: BadgeTone.info),
                  ],
                  onTap: () => unawaited(
                    showMemberPanel(context, user, widget.departments),
                  ),
                ),
            ],
          )
        else if (!_all || found != null)
          EmptyState(
            keyword.isNotEmpty
                ? '찾는 사람이 없어요.'
                : _all
                ? '가입한 사용자가 없어요.'
                : '아직 학생회 구성원이 없어요. 전체 사용자에서 찾아 추가해 주세요.',
          ),
        if (_all && found != null && found.total > found.users.length)
          NoteText(
            '${found.total}명 가운데 ${found.users.length}명만 보여요. '
            '이름이나 이메일을 더 자세히 적어 주세요.',
          ),
      ],
    );
  }
}

class _Departments extends StatelessWidget {
  const _Departments(this.council, this.departments);

  final List<Member> council;
  final List<DepartmentRef> departments;

  Future<void> _delete(
    BuildContext context,
    DepartmentRef department,
    int count,
  ) async {
    final ok = await showConfirm(
      context,
      title: '‘${department.name}’ 부서를 삭제할까요?',
      message:
          '${count > 0 ? '구성원 $count명의 부서 배정이 풀리고, ' : ''}'
          '이 부서에 연결된 활동·업무·설문·질의는 담당 부서가 비게 돼요. 되돌릴 수 없어요.',
      confirm: '삭제',
      negative: true,
    );
    if (!ok) return;
    try {
      await deleteDepartment(department.id);
    } on Exception catch (caught) {
      if (context.mounted) {
        showToast(context, errorMessage(caught, '부서를 바꾸지 못했어요.'));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: Gap.s400,
      children: [
        KitButton(
          '부서 만들기',
          icon: KitIcons.add,
          tone: ButtonTone.accent,
          solid: true,
          expand: true,
          onTap: () => unawaited(
            _showNameSheet(
              context,
              title: '부서 만들기',
              button: '만들기',
              fallback: '부서를 만들지 못했어요.',
              save: createDepartment,
            ),
          ),
        ),
        if (departments.isEmpty)
          const EmptyState('아직 부서가 없어요.')
        else
          ListCard(
            rows: [
              for (final department in departments)
                Builder(
                  builder: (context) {
                    final members = council
                        .where((user) => user.department?.id == department.id)
                        .toList();
                    final heads = members
                        .where((user) => user.role == DepartmentRole.head)
                        .map((user) => user.name)
                        .join(', ');
                    return Padding(
                      padding: const EdgeInsets.fromLTRB(20, 12, 12, 4),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            department.name,
                            style: KitText.body.strong.on(c.glyph),
                          ),
                          AsideText(
                            '구성원 ${members.length}명'
                            '${heads.isEmpty ? '' : ' · 부서 관리 $heads'}',
                          ),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.end,
                            spacing: Gap.s200,
                            children: [
                              KitTextButton(
                                '이름 바꾸기',
                                small: true,
                                onTap: () => unawaited(
                                  _showNameSheet(
                                    context,
                                    title: '이름 바꾸기',
                                    button: '저장',
                                    initial: department.name,
                                    fallback: '부서를 바꾸지 못했어요.',
                                    save: (name) =>
                                        renameDepartment(department.id, name),
                                  ),
                                ),
                              ),
                              KitTextButton(
                                '삭제',
                                small: true,
                                tone: ButtonTone.negative,
                                onTap: () => unawaited(
                                  _delete(context, department, members.length),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    );
                  },
                ),
            ],
          ),
      ],
    );
  }
}

Future<void> _showNameSheet(
  BuildContext context, {
  required String title,
  required String button,
  required String fallback,
  required Future<void> Function(String name) save,
  String initial = '',
}) => showKitSheet<void>(
  context,
  title: title,
  builder: (_) => _NameForm(
    initial: initial,
    button: button,
    fallback: fallback,
    save: save,
  ),
);

class _NameForm extends StatefulWidget {
  const _NameForm({
    required this.initial,
    required this.button,
    required this.fallback,
    required this.save,
  });

  final String initial;
  final String button;
  final String fallback;
  final Future<void> Function(String name) save;

  @override
  State<_NameForm> createState() => _NameFormState();
}

class _NameFormState extends State<_NameForm> with ActionState {
  late String _name = widget.initial;

  Future<void> _submit() async {
    final name = _name.trim();
    if (name.isEmpty) return;
    final done =
        name == widget.initial ||
        await run(() => widget.save(name), fallback: widget.fallback);
    if (done && mounted) Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    padding: const EdgeInsets.fromLTRB(20, 8, 20, 20),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: Gap.s400,
      children: [
        Field(
          label: '부서 이름',
          error: error,
          child: KitInput(
            initialValue: widget.initial,
            semanticLabel: '부서 이름',
            placeholder: '예: 홍보부',
            maxLength: 40,
            autofocus: true,
            textInputAction: TextInputAction.done,
            error: error != null,
            onSubmitted: _submit,
            onChanged: (value) => setState(() {
              _name = value;
              error = null;
            }),
          ),
        ),
        KitButton(
          widget.button,
          size: ButtonSize.large,
          tone: ButtonTone.accent,
          solid: true,
          expand: true,
          onTap: busy || _name.trim().isEmpty ? null : _submit,
        ),
      ],
    ),
  );
}
