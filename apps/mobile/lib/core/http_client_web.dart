import 'package:http/browser_client.dart';
import 'package:http/http.dart' as http;

/// 웹(개발 미리보기): httpOnly 쿠키라 브라우저가 붙인다.
const managesCookies = false;

http.Client createHttpClient() => BrowserClient()..withCredentials = true;
