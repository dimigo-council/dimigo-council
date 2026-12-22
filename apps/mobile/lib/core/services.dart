import 'package:http/http.dart' as http;

import 'api_client.dart';
import 'config.dart';
import 'cookie_store.dart';
import 'http_client_io.dart'
    if (dart.library.js_interop) 'http_client_web.dart';
import 'session.dart';

/// 앱 전체가 함께 쓰는 API와 로그인 상태. main과 테스트가 [configureServices]로 정한다.
late ApiClient api;
late SessionController session;

/// [backend]를 주면 진짜 서버 대신 쓴다 (데모, 테스트).
void configureServices({http.Client? backend}) {
  final fake = backend != null;
  api = ApiClient(
    baseUrl: fake ? 'http://demo.invalid' : AppConfig.apiBaseUrl,
    http: backend ?? createHttpClient(),
    cookies: fake || !managesCookies
        ? MemoryCookieStore()
        : const SecureCookieStore(),
    managesCookies: fake || managesCookies,
  );
  session = SessionController(api);
}
