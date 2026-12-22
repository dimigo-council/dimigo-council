/// 빌드할 때 `--dart-define`으로 정하는 값.
abstract final class AppConfig {
  /// 백엔드 API 주소. 끝에 /를 붙이지 않는다.
  static const apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://api-dev.kdmhs.org',
  );

  /// 웹 사이트 주소 (https://…). 공유 링크와 Google 로그인이 돌아올 주소에 쓴다.
  static const webOrigin = String.fromEnvironment('WEB_ORIGIN');

  /// true면 서버 대신 앱 안의 예시 데이터를 쓴다 (개발·시연용).
  static const demo = bool.fromEnvironment('DEMO');
}
