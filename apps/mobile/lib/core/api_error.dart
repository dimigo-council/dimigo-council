/// 서버가 보낸 오류. [messages]는 서버 메시지 목록이다.
class ApiException implements Exception {
  const ApiException(this.status, [this.messages = const []]);

  final int status;
  final List<String> messages;

  @override
  String toString() =>
      messages.isEmpty ? '요청이 실패했습니다 ($status).' : messages.join('\n');
}

/// 서버에 닿지 못했을 때 (연결 끊김, 시간 초과)
class NetworkException implements Exception {
  const NetworkException();

  @override
  String toString() => '서버에 연결하지 못했습니다.';
}

/// 없는 화면이나 볼 수 없는 항목
class NotFoundException implements Exception {
  const NotFoundException(this.message);

  final String message;

  @override
  String toString() => message;
}

/// 404를 화면에 맞는 문구로 바꾼다.
Future<T> orNotFound<T>(Future<T> request, String message) async {
  try {
    return await request;
  } on ApiException catch (error) {
    if (error.status == 404) throw NotFoundException(message);
    rethrow;
  }
}

/// 서버의 영어 메시지 가운데 화면에 그대로 보일 수 있는 것
const _koreanMessages = {
  'Invalid or expired verification code': '코드가 맞지 않거나 만료됐어요. 다시 확인해 주세요.',
  'Email must use @dimigo.hs.kr': '@dimigo.hs.kr 계정만 사용할 수 있어요.',
  'Account already exists': '이미 가입한 계정이에요. 로그인해 주세요.',
  'Account is not registered': '가입하지 않은 계정이에요. 먼저 회원가입해 주세요.',
  'Invalid Google sign-in state': 'Google 로그인 정보가 맞지 않아요. 처음부터 다시 시도해 주세요.',
  'Google sign-in expired': 'Google 로그인 시간이 지났어요. 처음부터 다시 시도해 주세요.',
  'Invalid Google callback URL': 'Google 로그인 주소가 맞지 않아요. 처음부터 다시 시도해 주세요.',
  'A verified school Google account is required':
      '인증된 @dimigo.hs.kr Google 계정만 사용할 수 있어요.',
  'Complete onboarding first': '회원가입 정보를 먼저 입력해 주세요.',
  'Onboarding is already complete': '이미 회원가입을 마쳤어요.',
  'Only the 담당자 can change the scope': '공개 범위는 담당자만 바꿀 수 있어요.',
  'You have already responded': '이미 응답한 설문이에요.',
  'Survey is not accepting responses': '지금은 응답을 받지 않는 설문이에요.',
  'This survey needs the grade and class from sign-up':
      '학년·반을 수집하는 설문이라 회원가입 때 학년·반을 입력한 학생만 응답할 수 있어요.',
  'This survey is for other grades': '응답 대상 학년이 아니에요.',
  'Published surveys cannot be edited': '게시한 설문은 고칠 수 없어요.',
  'Activity has published surveys; unlink them first':
      '게시된 설문이 연결된 활동은 지울 수 없어요.',
  'Write an answer first': '답변을 먼저 적어 주세요.',
  '반려 needs a reason': '반려 사유를 적어 주세요.',
  'The inquiry changed; reload and try again':
      '그사이 질의가 바뀌었어요. 새로고침한 뒤 다시 시도해 주세요.',
  '익명 is available only for 전체 공개 inquiries': '익명은 전체 공개 질의에서만 고를 수 있어요.',
  '담당자 must be a student council member': '담당자는 학생회 임원이어야 해요.',
  'User is not a student council member': '학생회 임원이 아니에요.',
  'Department name already exists': '이미 있는 부서 이름이에요.',
  'Department not found': '부서를 찾지 못했어요. 새로고침해 주세요.',
  'User not found': '사용자를 찾지 못했어요. 새로고침해 주세요.',
  'Forbidden': '권한이 없어요.',
  'Unauthorized': '다시 로그인해 주세요.',
};

final _transition = RegExp(r'^Cannot change an inquiry from (.+) to (.+)$');

String _translate(String message) {
  final known = _koreanMessages[message];
  if (known != null) return known;
  final match = _transition.firstMatch(message);
  if (match != null) {
    return '${match[1]} 상태의 질의는 ${match[2]}(으)로 바꿀 수 없어요.';
  }
  return message;
}

/// 화면에 보여줄 오류 문구. 서버 메시지가 없으면 [fallback].
String errorMessage(Object error, String fallback) => switch (error) {
  ApiException(:final status, :final messages) =>
    status >= 500 || messages.isEmpty
        ? fallback
        : messages.map(_translate).join('\n'),
  NetworkException() || NotFoundException() => error.toString(),
  _ => fallback,
};
