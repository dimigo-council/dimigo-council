import 'package:dimigo_council/core/services.dart';
import 'package:dimigo_council/features/surveys/surveys_api.dart';
import 'package:dimigo_council/kit/kit.dart';
import 'package:flutter_test/flutter_test.dart';

import 'helpers.dart';

String _path(WidgetTester tester) => routerOf(tester).state.uri.path;

Future<void> _tapLabel(WidgetTester tester, String label) async {
  final target = find.bySemanticsLabel(label);
  await tester.ensureVisible(target.first);
  await tester.pumpAndSettle();
  await tester.tap(target.first);
  await tester.pumpAndSettle();
}

void main() {
  setUp(forgetSurveyDrafts);

  testWidgets('회원가입: 이메일 → 코드 → 정보 입력 → 홈', (tester) async {
    await openApp(tester);
    await tapText(tester, '회원가입');
    expect(_path(tester), '/signup');
    await tester.enterText(find.byType(KitInput).first, 'newbie@dimigo.hs.kr');
    await tester.pumpAndSettle();
    await tapText(tester, '인증 코드 받기');
    expect(_path(tester), '/signup/code');
    await tester.enterText(find.byType(KitInput).first, '000000');
    await tester.pumpAndSettle();
    if (_path(tester) == '/signup/code') await tapText(tester, '다음');
    expect(_path(tester), '/signup/info');
    await fill(tester, '닉네임', '새내기');
    await tapText(tester, '이용약관에 동의합니다. (필수)');
    await tapText(tester, '개인정보처리방침에 동의합니다. (필수)');
    await tapText(tester, '가입 완료');
    expect(_path(tester), '/');
    expect(text('안녕하세요, 새내기님'), findsOneWidget);
  });

  testWidgets('학생은 학생회 화면과 학생회 활동을 볼 수 없다', (tester) async {
    await openApp(tester, account: 'student');
    await go(tester, '/work/tasks');
    expect(_path(tester), '/');
    await go(tester, '/activities/22');
    expect(text('활동을 찾을 수 없습니다.'), findsOneWidget);
  });

  testWidgets('질의를 보내면 상세로 가고 목록에 보인다', (tester) async {
    await openApp(tester, account: 'student');
    await go(tester, '/inquiries');
    await tapText(tester, '질의하기');
    await tapText(tester, '질의 제출하기');
    expect(text('제목을 적어주세요.'), findsOneWidget);
    await fill(tester, '제목', '급식실 자리가 부족해요');
    await fill(tester, '내용', '점심시간에 줄이 너무 길어요.');
    await tapText(tester, '질의 제출하기');
    expect(_path(tester), '/inquiries/132');
    expect(text('급식실 자리가 부족해요'), findsWidgets);
    await _tapLabel(tester, '뒤로');
    expect(_path(tester), '/inquiries');
    expect(text('급식실 자리가 부족해요'), findsOneWidget);
  });

  testWidgets('설문: 필수 문항을 채우고 확인한 뒤 제출한다', (tester) async {
    await openApp(tester, account: 'student');
    await go(tester, '/surveys');
    await tapText(tester, '참여하기');
    expect(_path(tester), startsWith('/surveys/'));
    await go(tester, '/surveys/11');
    await tapText(tester, '다음 문항');
    expect(text('이 문항에 답해 주세요.'), findsNWidgets(2));
    await tapText(tester, '저녁');
    await tapText(tester, '교실');
    await tapText(tester, '기숙사');
    // 최대 2개라 세 번째는 골라지지 않는다.
    await tapText(tester, '도서관');
    expect(surveyDraft(11)['q2'], ['교실', '기숙사']);
    await tapText(tester, '다음 문항');
    await tapText(tester, '답변 확인');
    expect(text('교실, 기숙사'), findsOneWidget);
    await tapText(tester, '제출하기');
    await tapText(tester, '제출하기');
    expect(_path(tester), '/surveys');
    expect(text('응답 완료'), findsOneWidget);
  });

  testWidgets('학생회: 질의에 답변하고 처리 완료한다', (tester) async {
    await openApp(tester, account: 'council');
    await go(tester, '/work/inquiries/130');
    // 익명 작성자는 학생회에도 보이지 않는다.
    expect(textContaining('오세아'), findsNothing);
    await tapText(tester, '반려하기');
    expect(text('반려 사유를 답변에 적어주세요.'), findsOneWidget);
    await fill(tester, '답변', '내일 수리 기사님이 오세요.');
    await tapText(tester, '답변 보내기');
    expect(text('내일 수리 기사님이 오세요.'), findsOneWidget);
    await tapText(tester, '처리 완료');
    await tapText(tester, '처리 완료');
    expect(text('처리 완료된 질의라 더 처리할 수 없어요.'), findsOneWidget);
  });

  testWidgets('학생회: 질의를 활동으로 등록하면 연결된다', (tester) async {
    await openApp(tester, account: 'council');
    await go(tester, '/work/inquiries/130');
    await tapText(tester, '활동으로 등록');
    expect(find.textContaining('활동 후보로 올라왔어요'), findsOneWidget);
    await tapText(tester, '활동 등록');
    expect(_path(tester), '/work/activities/25');
    expect(text('질의 #130 연결'), findsOneWidget);
    await tapText(tester, '이력 추가');
    await fill(tester, '제목', '시설팀과 통화');
    await tapText(tester, '이력 추가');
    expect(_path(tester), '/work/activities/25');
    expect(text('시설팀과 통화'), findsOneWidget);
  });

  testWidgets('학생회: 업무를 만들고 기록으로 상태를 바꾼다', (tester) async {
    await openApp(tester, account: 'council');
    await go(tester, '/work/tasks');
    await tapText(tester, '업무 추가');
    await fill(tester, '업무 제목', '포스터 만들기');
    await tapText(tester, '업무 저장');
    expect(_path(tester), '/work/tasks/46');
    await tapText(tester, '검토 요청');
    await fill(tester, '바뀐 내용', '시안을 올렸어요');
    await tapText(tester, '기록');
    expect(text('시안을 올렸어요'), findsOneWidget);
    expect(text('검토 요청'), findsNWidgets(2));
  });

  testWidgets('학생회: 설문을 만들어 게시한다', (tester) async {
    await openApp(tester, account: 'council');
    await go(tester, '/work/surveys');
    await tapText(tester, '설문 만들기');
    expect(_path(tester), '/work/surveys/12/edit');
    await tapText(tester, '설문 게시');
    expect(textContaining('설문 제목을 적어 주세요.'), findsWidgets);
    await fill(tester, '설문 제목', '매점 만족도');
    await fill(tester, '문항 1 질문', '매점은 어때요?');
    await fill(tester, '문항 1 옵션 1', '좋아요');
    await fill(tester, '문항 1 옵션 2', '별로예요');
    await tapText(tester, '옵션 추가');
    await fill(tester, '문항 1 옵션 3', '모르겠어요');
    await tapText(tester, '임시 저장');
    expect(text('저장했어요.'), findsOneWidget);
    final saved = await getSurvey(12);
    expect(saved.title, '매점 만족도');
    expect(saved.questions.single.options, ['좋아요', '별로예요', '모르겠어요']);
  });

  testWidgets('관리자: 부서를 만들고 사용자를 학생회에 추가한다', (tester) async {
    await openApp(tester, account: 'admin');
    await go(tester, '/work/members');
    await tapText(tester, '전체 사용자');
    await fill(tester, '사용자 찾기', '오세아');
    await tester.pump(const Duration(milliseconds: 300));
    await tester.pumpAndSettle();
    await tapText(tester, '오세아');
    await tapText(tester, '학생회에 추가');
    expect(text('구성원 6'), findsOneWidget);
    await tapText(tester, '부서 4');
    await tapText(tester, '부서 만들기');
    await fill(tester, '부서 이름', '홍보부');
    await tapText(tester, '만들기');
    expect(text('부서 5'), findsOneWidget);
  });

  testWidgets('탭을 옮겨도 다른 화면에서 바꾼 내용이 보인다', (tester) async {
    await openApp(tester, account: 'council');
    await go(tester, '/work');
    await tapText(tester, '업무');
    expect(_path(tester), '/work/tasks');
    await tapText(tester, '홈');
    await tapText(tester, '와이파이 설문 결과 정리');
    expect((await api.get('/tasks/45') as Map)['status'], '완료');
  });

  testWidgets('연결이 끊기면 안내하고 다시 시도하면 열린다', (tester) async {
    final backend = await openApp(tester, account: 'student');
    backend.offline = true;
    await go(tester, '/activities/24');
    expect(text('화면을 불러오지 못했습니다'), findsOneWidget);
    backend.offline = false;
    await tapText(tester, '다시 시도');
    expect(text('교내 와이파이 속도 개선'), findsWidgets);
  });

  testWidgets('로그아웃하면 첫 화면으로 간다', (tester) async {
    await openApp(tester, account: 'student');
    await _tapLabel(tester, '내 메뉴');
    await tapText(tester, '로그아웃');
    expect(session.current, isNull);
    expect(_path(tester), isIn(['/welcome', '/login']));
  });
}
