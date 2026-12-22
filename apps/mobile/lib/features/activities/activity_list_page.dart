import 'package:material_ui/material_ui.dart';

import '../../kit/kit.dart';
import '../status.dart';
import 'activities_api.dart';
import 'activity_widgets.dart';

/// 활동 목록. 학생 화면은 전체 공개 활동과 연계 정보, 학생회 화면은 모든 활동과 등록 버튼.
class ActivityListPage extends StatefulWidget {
  const ActivityListPage({super.key, required this.council});

  final bool council;

  @override
  State<ActivityListPage> createState() => _ActivityListPageState();
}

class _ActivityListPageState extends State<ActivityListPage> {
  static const _all = '전체';
  String _filter = _all;

  bool get _council => widget.council;

  Future<(List<Activity>, bool)> _load() async {
    final (activities, draft) = await (
      listActivities(publicOnly: !_council),
      _council ? getActivityDraft() : Future<ActivityInput?>.value(),
    ).wait;
    return (activities, draft != null);
  }

  @override
  Widget build(BuildContext context) => AsyncView(
    load: _load,
    builder: (context, data) {
      final (activities, hasDraft) = data;
      final visible = activities
          .where((item) => _filter == _all || item.status == _filter)
          .toList();
      return PageBody(
        children: [
          PageHeading(
            '활동',
            actions: [
              if (_council)
                KitButton(
                  '활동 등록',
                  icon: KitIcons.add,
                  tone: ButtonTone.accent,
                  solid: true,
                  onTap: () => open(context, '/work/activities/new'),
                ),
            ],
          ),
          if (hasDraft)
            KitCard(
              spacing: Gap.s200,
              children: [
                const NoteText('임시 저장한 활동이 있어요.'),
                KitButton(
                  '불러오기',
                  expand: true,
                  onTap: () => open(context, '/work/activities/new?draft=1'),
                ),
              ],
            ),
          FilterChips(
            items: {
              _all: _all,
              for (final status in activityStatuses) status: status,
            },
            value: _filter,
            onChanged: (value) => setState(() => _filter = value),
          ),
          if (visible.isEmpty)
            EmptyState(
              activities.isEmpty ? '아직 공개된 활동이 없습니다.' : '이 상태의 활동이 없습니다.',
            )
          else
            ListCard(
              rows: [
                for (final activity in visible)
                  ActivityRow(
                    activity,
                    note: _council ? null : activity.note,
                    onTap: () => open(
                      context,
                      basePath(_council, '/activities/${activity.id}'),
                    ),
                  ),
              ],
            ),
        ],
      );
    },
  );
}
