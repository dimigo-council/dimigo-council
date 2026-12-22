import 'package:material_ui/material_ui.dart';

import '../../kit/kit.dart';
import '../tasks/task_widgets.dart';
import 'members_api.dart';

/// 구성원 관리 창: 학생회 권한, 부서 배정. 바꾸면 닫히고 목록이 새로워진다.
Future<void> showMemberPanel(
  BuildContext context,
  Member user,
  List<DepartmentRef> departments,
) => showKitSheet<void>(
  context,
  title: user.name,
  builder: (_) => _MemberPanel(user, departments),
);

/// 화면에 보이는 권한: 학생회가 아니면 '학생회 아님'
String _permissionOf(Member user) => user.isAdmin
    ? '관리자'
    : user.isCouncil
    ? user.permission
    : '학생회 아님';

class _MemberPanel extends StatefulWidget {
  const _MemberPanel(this.user, this.departments);

  final Member user;
  final List<DepartmentRef> departments;

  @override
  State<_MemberPanel> createState() => _MemberPanelState();
}

class _MemberPanelState extends State<_MemberPanel> with ActionState {
  Member get _user => widget.user;
  late int? _departmentId = _user.department?.id;
  late DepartmentRole _role = _user.role ?? DepartmentRole.member;
  late String _position = _user.customPosition ?? '';

  bool get _unchanged =>
      _departmentId == _user.department?.id &&
      _role == (_user.role ?? DepartmentRole.member) &&
      _position.trim() == (_user.customPosition ?? '');

  Future<void> _apply(
    Future<void> Function() change, {
    required String fallback,
    required String message,
  }) async {
    final done = await run(change, fallback: fallback);
    if (!done || !mounted) return;
    showToast(context, message);
    Navigator.pop(context);
  }

  Future<void> _setCouncil(bool on) => _apply(
    () => setCouncil(_user.id, on),
    fallback: '학생회 권한을 바꾸지 못했어요.',
    message: on ? '${_user.name}님을 학생회에 추가했어요.' : '${_user.name}님을 학생회에서 뺐어요.',
  );

  Future<void> _revoke() async {
    final department = _user.department;
    final ok = await showConfirm(
      context,
      title: '학생회에서 뺄까요?',
      message:
          '${_user.name}님을 학생회에서 빼면 '
          '${department == null ? '학생회 화면에 들어갈 수 없게 돼요.' : '${department.name} 소속도 함께 지워져요.'}',
      confirm: '빼기',
      negative: true,
    );
    if (ok && mounted) await _setCouncil(false);
  }

  Future<void> _saveDepartment() async {
    final id = _departmentId;
    if (id == null) {
      setState(() => error = '부서를 골라 주세요.');
      return;
    }
    final position = _position.trim();
    await _apply(
      () => assignDepartment(
        _user.id,
        departmentId: id,
        role: _role,
        position: position.isEmpty ? null : position,
      ),
      fallback: '부서를 바꾸지 못했어요.',
      message: '부서를 저장했어요.',
    );
  }

  @override
  Widget build(BuildContext context) {
    final department = _user.department;
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: Gap.s400,
        children: [
          Column(
            spacing: Gap.s150,
            children: [
              FactLine(KitIcons.link, '이메일', _user.email),
              if (_user.classText.isNotEmpty)
                FactLine(KitIcons.school, '학반', _user.classText),
              FactLine(KitIcons.shield, '권한', _permissionOf(_user)),
              if (department != null)
                FactLine(
                  KitIcons.groups,
                  '부서',
                  '${department.name} · ${_user.position}',
                ),
            ],
          ),
          if (error case final error?)
            KitBanner(error, tone: BannerTone.negative),
          if (_user.isCouncil) ...[
            const KitDivider(),
            if (widget.departments.isEmpty)
              const NoteText('먼저 부서 탭에서 부서를 만들어 주세요.')
            else ...[
              SelectField<int?>(
                label: '부서',
                items: {
                  if (department == null) null: '부서를 골라 주세요',
                  for (final item in widget.departments) item.id: item.name,
                },
                value: _departmentId,
                onChanged: (value) => setState(() => _departmentId = value),
              ),
              SelectField(
                label: '부서 권한',
                hint: '부서 관리는 부서의 활동·업무·설문을 관리해요.',
                items: const {
                  DepartmentRole.member: '일반',
                  DepartmentRole.head: '부서 관리',
                },
                value: _role,
                onChanged: (value) => setState(() => _role = value),
              ),
              Field(
                label: '직책',
                optional: true,
                hint: '비워 두면 부서 권한에 따라 부장·부원으로 보여요.',
                child: KitInput(
                  initialValue: _position,
                  semanticLabel: '직책',
                  maxLength: 40,
                  placeholder: _role == DepartmentRole.head ? '부장' : '부원',
                  onChanged: (value) => setState(() => _position = value),
                ),
              ),
              KitButton(
                department == null ? '배정' : '저장',
                size: ButtonSize.large,
                tone: ButtonTone.accent,
                solid: true,
                expand: true,
                onTap: busy || _unchanged ? null : _saveDepartment,
              ),
            ],
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              children: [
                if (department != null)
                  KitTextButton(
                    '부서에서 빼기',
                    tone: ButtonTone.negative,
                    onTap: busy
                        ? null
                        : () => _apply(
                            () => removeFromDepartment(_user.id),
                            fallback: '부서를 바꾸지 못했어요.',
                            message: '부서에서 뺐어요.',
                          ),
                  ),
                KitTextButton(
                  '학생회에서 빼기',
                  tone: ButtonTone.negative,
                  onTap: busy ? null : _revoke,
                ),
              ],
            ),
          ] else
            KitButton(
              '학생회에 추가',
              size: ButtonSize.large,
              tone: ButtonTone.accent,
              solid: true,
              expand: true,
              onTap: busy ? null : () => _setCouncil(true),
            ),
          KitBanner(
            '학생회 권한은 15분 안에 그 사람 화면에 반영돼요.'
            '${_user.isAdmin ? ' 관리자 권한은 여기서 바꿀 수 없어요.' : ''}',
          ),
        ],
      ),
    );
  }
}
