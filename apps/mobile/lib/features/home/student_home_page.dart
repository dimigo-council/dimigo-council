import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_client.dart';
import '../../core/format.dart';
import '../../core/services.dart';
import '../../kit/kit.dart';
import '../activities/activities_api.dart';
import '../activities/activity_widgets.dart';
import '../inquiries/inquiries_api.dart';
import '../status.dart';
import '../surveys/surveys_api.dart';
import 'home_widgets.dart';

/// 학생 홈
class StudentHomePage extends StatelessWidget {
  const StudentHomePage({super.key});

  Future<(Json, List<Activity>, List<Survey>, List<Inquiry>)> _load() async {
    final (counts, activities, surveys, inquiries) = await (
      api.get('/home/student'),
      listActivities(publicOnly: true, hideOnHold: true),
      listSurveys(),
      listInquiries(mine: true),
    ).wait;
    return (counts as Json, activities, surveys, inquiries);
  }

  @override
  Widget build(BuildContext context) => AsyncView(
    load: _load,
    builder: (context, data) {
      final (counts, activities, surveys, inquiries) = data;
      final c = context.colors;
      return PageBody(
        spacing: Gap.s550,
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 40),
        children: [
          Greeting(
            '참여할 수 있는 설문이 ${counts['openSurveyCount']}개 있고, '
            '내 질의 ${counts['answeredInquiryCount']}건에 답변이 달렸어요.',
          ),
          KitButton(
            '질의하기',
            icon: KitIcons.add,
            size: ButtonSize.large,
            tone: ButtonTone.accent,
            solid: true,
            expand: true,
            onTap: () => open(context, '/inquiries/new'),
          ),
          UrgentSurveyCard(surveys: surveys, council: false),
          ActivityStatusSection(
            activities: activities,
            onMore: () => context.go('/activities'),
            onOpen: (activity) => open(context, '/activities/${activity.id}'),
          ),
          KitCard(
            title: '내 질의',
            aside: KitTextButton(
              '질문과 건의',
              small: true,
              trailingIcon: KitIcons.arrowForwardIos,
              onTap: () => context.go('/inquiries?mine=1'),
            ),
            spacing: Gap.s400,
            children: [
              if (inquiries.isEmpty) const NoteText('아직 보낸 질의가 없어요.'),
              for (final inquiry in inquiries.take(3))
                Pressable(
                  radius: Corner.s,
                  onTap: () => open(context, '/inquiries/${inquiry.id}'),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: Gap.s150,
                    children: [
                      KText(
                        inquiry.title,
                        style: KitText.callout.strong.on(c.glyph),
                      ),
                      Row(
                        spacing: Gap.s200,
                        children: [
                          KitBadge(
                            inquiry.status,
                            tone: inquiryTone(inquiry.status),
                          ),
                          Expanded(
                            child: AsideText(
                              '${inquiry.department ?? '담당자 배정 대기'}'
                              ' · ${shortDate(inquiry.submittedAt)}',
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ],
      );
    },
  );
}
