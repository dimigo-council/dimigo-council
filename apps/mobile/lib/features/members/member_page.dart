import 'package:material_ui/material_ui.dart';

import '../../core/services.dart';
import '../../kit/kit.dart';
import 'member_admin.dart';
import 'members_api.dart';

/// 구성원·권한. 관리자는 관리 화면, 다른 학생회 임원은 목록만 본다.
class MemberPage extends StatelessWidget {
  const MemberPage({super.key});

  @override
  Widget build(BuildContext context) => SubPage(
    title: '구성원·권한',
    // 관리자는 학생회가 아니어도 들어온다. 관리 화면은 관리자 API만 쓴다.
    body: session.current?.isAdmin ?? false
        ? AsyncView(
            load: () => (listCouncilUsers(), listDepartments()).wait,
            builder: (context, data) =>
                MemberAdmin(council: data.$1, departments: data.$2),
          )
        : AsyncView(
            load: listMembers,
            builder: (context, members) => _MemberList(members),
          ),
  );
}

const _permissionNote = {
  '관리자': '모든 화면과 권한 관리',
  '부서 관리': '부서의 활동·업무·설문 관리',
  '일반': '맡은 업무와 활동 보기',
};

class _MemberList extends StatefulWidget {
  const _MemberList(this.members);

  final List<Member> members;

  @override
  State<_MemberList> createState() => _MemberListState();
}

class _MemberListState extends State<_MemberList> {
  String _department = '';
  String _permission = '';
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final keyword = _query.trim();
    final visible = widget.members
        .where((m) => _department.isEmpty || m.department?.name == _department)
        .where((m) => _permission.isEmpty || m.permission == _permission)
        .where((m) => m.name.contains(keyword))
        .toList();
    return PageBody(
      children: [
        KitInput(
          semanticLabel: '구성원 찾기',
          placeholder: '이름으로 찾기',
          leadingIcon: KitIcons.search,
          textInputAction: TextInputAction.search,
          onChanged: (value) => setState(() => _query = value),
        ),
        Wrap(
          spacing: Gap.s200,
          runSpacing: Gap.s200,
          children: [
            ChipSelect(
              title: '부서',
              active: _department.isNotEmpty,
              items: {
                '': '부서: 전체',
                for (final member in widget.members)
                  if (member.department case final department?)
                    department.name: '부서: ${department.name}',
              },
              value: _department,
              onChanged: (value) => setState(() => _department = value),
            ),
            ChipSelect(
              title: '권한',
              active: _permission.isNotEmpty,
              items: {
                '': '권한: 전체',
                for (final name in _permissionNote.keys) name: '권한: $name',
              },
              value: _permission,
              onChanged: (value) => setState(() => _permission = value),
            ),
          ],
        ),
        if (visible.isEmpty)
          EmptyState(
            widget.members.isEmpty ? '아직 학생회 구성원이 없습니다.' : '조건에 맞는 구성원이 없습니다.',
          )
        else
          ListCard(
            rows: [
              for (final member in visible)
                PersonRow(
                  member,
                  details: [
                    member.classText,
                    member.department?.name ?? '부서 없음',
                    member.position,
                  ],
                  badges: [KitBadge(member.permission, small: true)],
                ),
            ],
          ),
        KitCard(
          title: '권한 안내',
          smallTitle: true,
          children: [
            for (final MapEntry(key: name, value: note)
                in _permissionNote.entries)
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(
                    width: 80,
                    child: Text(
                      name,
                      style: KitText.callout.strong.on(c.glyph),
                    ),
                  ),
                  Expanded(child: NoteText(note)),
                ],
              ),
          ],
        ),
      ],
    );
  }
}

/// 사람 한 줄: 이름, 설명, 배지
class PersonRow extends StatelessWidget {
  const PersonRow(
    this.member, {
    super.key,
    required this.details,
    this.badges = const [],
    this.onTap,
  });

  final Member member;
  final List<String> details;
  final List<Widget> badges;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final row = Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      child: Row(
        spacing: Gap.s300,
        children: [
          const PersonAvatar(size: 36),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: Gap.s50,
              children: [
                Wrap(
                  spacing: Gap.s150,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(member.name, style: KitText.body.strong.on(c.glyph)),
                    if (member.id == session.current?.id)
                      const KitBadge('나', small: true),
                  ],
                ),
                Text(
                  details.where((text) => text.isNotEmpty).join(' · '),
                  style: KitText.footnote.on(c.glyphSecondary),
                ),
              ],
            ),
          ),
          ...badges,
          if (onTap != null)
            KitIcon(
              KitIcons.arrowForwardIos,
              size: 16,
              color: c.glyphQuaternary,
            ),
        ],
      ),
    );
    return onTap == null
        ? MergeSemantics(child: row)
        : Pressable(onTap: onTap, radius: BorderRadius.zero, child: row);
  }
}
