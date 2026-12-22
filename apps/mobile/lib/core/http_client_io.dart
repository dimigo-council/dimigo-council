import 'package:http/http.dart' as http;

/// 앱: 쿠키를 ApiClient가 직접 붙인다.
const managesCookies = true;

http.Client createHttpClient() => http.Client();
