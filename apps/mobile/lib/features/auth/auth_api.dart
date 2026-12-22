import '../../core/api_client.dart';
import '../../core/config.dart';
import '../../core/services.dart';
import '../../core/session.dart';

/// 로그인·회원가입 API (백엔드 /auth)

/// 인증 코드를 다시 받을 수 있을 때까지 (초)
const resendSeconds = 60;

enum AuthFlow { login, signup }

bool isSchoolEmail(String email) =>
    email.indexOf('@') > 0 && email.toLowerCase().endsWith('@dimigo.hs.kr');

/// 인증 코드 메일을 보낸다. 서버는 계정이 있는지 알려주지 않고 늘 같은 응답을 준다.
Future<void> requestCode(AuthFlow flow, String email) => api.request(
  'POST',
  '/auth/${flow.name}/email',
  body: {'email': email},
  auth: false,
);

Future<Session?> _start(Future<dynamic> tokens) async =>
    session.start((await tokens as Json)['accessToken'] as String);

/// 코드를 확인하고 로그인한다. 돌려준 세션으로 다음 화면을 정한다.
Future<Session?> verifyCode(AuthFlow flow, String email, String code) => _start(
  api.request(
    'POST',
    '/auth/${flow.name}/email/callback',
    body: {'email': email, 'code': code},
    auth: false,
  ),
);

/// Google이 돌아올 주소는 서버에 등록한 웹 주소여야 한다. 앱은 그 주소를 앱 링크로 받는다.
bool get googleAvailable => AppConfig.webOrigin.isNotEmpty;

/// Google 로그인 주소. 서버가 심는 OAuth state 쿠키는 ApiClient가 기억한다.
Future<Uri> googleLoginUrl(AuthFlow flow) async {
  final result = await api.get(
    '/auth/${flow.name}/google',
    query: {
      'redirectUri': '${AppConfig.webOrigin}/google/${flow.name}/callback',
    },
    auth: false,
  ) as Json;
  return Uri.parse(result['url'] as String);
}

/// Google에서 돌아온 code·state·iss를 서버에 넘겨 로그인한다.
Future<Session?> finishGoogle(
  AuthFlow flow, {
  required String code,
  required String state,
  String? iss,
}) => _start(
  api.request(
    'POST',
    '/auth/${flow.name}/google/callback',
    body: {'code': code, 'state': state, 'iss': ?iss},
    auth: false,
  ),
);

/// 회원가입 정보 입력. 학년·반·성별은 고를 때만 보낸다.
Future<Session?> signup({
  required String nickname,
  int? grade,
  int? classNumber,
  String? gender,
}) => _start(
  api.post('/auth/signup/onboarding', {
    'name': nickname,
    'grade': ?grade,
    'class': ?classNumber,
    'gender': ?gender,
  }),
);
