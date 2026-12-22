import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/services.dart';
import '../../kit/kit.dart';
import '../inquiries/inquiries_api.dart';
import '../members/members_api.dart';
import 'activities_api.dart';

typedef _Data = ({
  List<Inquiry> inquiries,
  List<Member> members,
  List<DepartmentRef> departments,
  ActivityInput initial,
  bool restored,
});

/// 활동 등록. [inquiryId]가 있으면 그 질의를 연결해 시작하고(질의의 "활동으로 등록"),
/// [restore]면 임시 저장한 내용을 불러온다(활동 목록의 "불러오기").
class ActivityNewPage extends StatelessWidget {
  const ActivityNewPage({super.key, this.inquiryId, this.restore = false});

  final int? inquiryId;
  final bool restore;

  Future<_Data> _load() async {
    final (inquiries, members, departments, draft) = await (
      listInquiries(),
      listMembers(),
      listDepartments(),
      restore ? getActivityDraft() : Future<ActivityInput?>.value(),
    ).wait;
    final from = inquiries.where((item) => item.id == inquiryId).firstOrNull;
    return (
      inquiries: inquiries,
      members: members,
      departments: departments,
      initial:
          draft ??
          ActivityInput(
            title: from?.title ?? '',
            inquiryIds: [?from?.id],
            firstRecord: from == null
                ? ''
                : '‘${from.title}’ 질의가 공감 ${from.likes}개를 받아 활동 후보로 올라왔어요.',
            department: from?.department,
          ),
      restored: draft != null,
    );
  }

  @override
  Widget build(BuildContext context) => SubPage(
    title: '활동 등록',
    body: AsyncView(
      load: _load,
      builder: (context, data) => _ActivityForm(data),
    ),
  );
}

class _ActivityForm extends StatefulWidget {
  const _ActivityForm(this.data);

  final _Data data;

  @override
  State<_ActivityForm> createState() => _ActivityFormState();
}

class _ActivityFormState extends State<_ActivityForm> with ActionState {
  late final _initial = widget.data.initial;
  final _scroll = ScrollController();
  late String _title = _initial.title;
  late String _firstRecord = _initial.firstRecord;
  late String _description = _initial.description;
  late String _scope = _initial.scope;
  late final _inquiryIds = [..._initial.inquiryIds];
  late String _department = _initial.department ?? _myDepartment;
  late String _ownerId = _knownOwner(_initial.ownerId);
  String? _titleError;

  String get _myDepartment {
    final mine = session.current?.department;
    return widget.data.departments.any((item) => item.name == mine)
        ? mine!
        : '';
  }

  String _knownOwner(String id) {
    final wanted = id.isEmpty ? session.current?.id : id;
    return widget.data.members.any((member) => member.id == wanted)
        ? wanted!
        : '';
  }

  ActivityInput get _values => ActivityInput(
    title: _title,
    description: _description,
    inquiryIds: _inquiryIds,
    firstRecord: _firstRecord,
    department: _department,
    ownerId: _ownerId,
    scope: _scope,
  );

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _saveDraft() async {
    final saved = await run(
      () => saveActivityDraft(_values),
      fallback: '임시 저장하지 못했습니다.',
    );
    if (saved && mounted) {
      showToast(context, '임시 저장했어요. 활동 목록의 불러오기로 이어서 쓸 수 있어요.');
    }
  }

  Future<void> _submit() async {
    if (_title.trim().isEmpty) {
      setState(() => _titleError = '활동 제목을 적어주세요.');
      await _scroll.animateTo(
        0,
        duration: const Duration(milliseconds: 250),
        curve: Curves.easeOut,
      );
      return;
    }
    late int id;
    final done = await run(
      () async => id = await createActivity(_values, widget.data.departments),
      fallback: '등록하지 못했습니다. 잠시 후 다시 시도해주세요.',
    );
    if (done && mounted) context.pushReplacement('/work/activities/$id');
  }

  Future<void> _addInquiry() async {
    final picked = await showSelectSheet<int?>(
      context,
      title: '질의 연결',
      value: null,
      items: {
        for (final item in widget.data.inquiries)
          if (!_inquiryIds.contains(item.id))
            item.id: '질의 #${item.id} · ${item.title}',
      },
    );
    if (picked case (final int id,)) setState(() => _inquiryIds.add(id));
  }

  @override
  Widget build(BuildContext context) {
    final titles = {
      for (final item in widget.data.inquiries) item.id: item.title,
    };
    return PageBody(
      controller: _scroll,
      bottom: [
        KitButton(
          '임시 저장',
          size: ButtonSize.large,
          expand: true,
          onTap: busy ? null : _saveDraft,
        ),
        KitButton(
          '활동 등록',
          size: ButtonSize.large,
          tone: ButtonTone.accent,
          solid: true,
          expand: true,
          onTap: busy ? null : _submit,
        ),
      ],
      children: [
        if (widget.data.restored) const KitBanner('임시 저장한 내용을 불러왔어요.'),
        if (error case final error?)
          KitBanner(error, tone: BannerTone.negative),
        KitCard(
          title: '활동 정보',
          spacing: Gap.s550,
          children: [
            Field(
              label: '활동 제목',
              error: _titleError,
              child: KitInput(
                initialValue: _title,
                semanticLabel: '활동 제목',
                maxLength: 60,
                error: _titleError != null,
                onChanged: (value) => setState(() {
                  _title = value;
                  _titleError = null;
                }),
              ),
            ),
            Field(
              label: '연결 질의',
              hint: '질의를 연결하면 활동 상세에 질의 기록이 자동으로 남아요.',
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: Gap.s100,
                children: [
                  for (final id in _inquiryIds)
                    Row(
                      children: [
                        Expanded(
                          child: KText(
                            '질의 #$id · ${titles[id] ?? '볼 수 없는 질의'}',
                            style: KitText.callout.on(context.colors.glyph),
                          ),
                        ),
                        KitIconButton(
                          KitIcons.close,
                          size: 18,
                          label: '질의 #$id 빼기',
                          onTap: () => setState(() => _inquiryIds.remove(id)),
                        ),
                      ],
                    ),
                  KitButton(
                    _inquiryIds.isEmpty ? '질의 연결하기' : '질의 더 연결하기',
                    icon: KitIcons.add,
                    onTap: _addInquiry,
                  ),
                ],
              ),
            ),
            Field(
              label: '첫 추진 기록',
              hint: '활동 상세 진행 기록의 첫 항목으로 남아요.',
              child: KitInput(
                initialValue: _firstRecord,
                semanticLabel: '첫 추진 기록',
                maxLength: 100,
                onChanged: (value) => _firstRecord = value,
              ),
            ),
            Field(
              label: '활동 설명',
              child: KitInput(
                initialValue: _description,
                semanticLabel: '활동 설명',
                maxLength: 500,
                lines: 4,
                showCount: true,
                onChanged: (value) => _description = value,
              ),
            ),
          ],
        ),
        KitCard(
          title: '관리 설정',
          spacing: Gap.s550,
          children: [
            SelectField(
              label: '담당 부서',
              items: {
                '': '부서 없음',
                for (final item in widget.data.departments)
                  item.name: item.name,
              },
              value: _department,
              onChanged: (value) => setState(() => _department = value),
            ),
            SelectField(
              label: '담당자',
              items: {
                if (_ownerId.isEmpty) '': '나 (등록하는 사람)',
                for (final member in widget.data.members)
                  member.id: member.label,
              },
              value: _ownerId,
              onChanged: (value) => setState(() => _ownerId = value),
            ),
            Field(
              label: '공개 범위',
              hint: '전체 공개는 모든 학생이, 학생회는 학생회 임원만 볼 수 있어요.',
              child: Column(
                spacing: Gap.s200,
                children: [
                  for (final scope in activityScopes)
                    OptionCard(
                      title: scope,
                      checked: _scope == scope,
                      onTap: () => setState(() => _scope = scope),
                    ),
                ],
              ),
            ),
          ],
        ),
      ],
    );
  }
}
