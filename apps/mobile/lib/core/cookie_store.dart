import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// 서버가 심는 쿠키(refresh_token, oauth_state)를 두는 곳.
abstract interface class CookieStore {
  Future<String?> read(String name);
  Future<void> write(String name, String value);
  Future<void> delete(String name);
}

/// 기기의 보안 저장소 (Android Keystore, iOS Keychain)
class SecureCookieStore implements CookieStore {
  const SecureCookieStore([this._storage = const FlutterSecureStorage()]);

  final FlutterSecureStorage _storage;

  @override
  Future<String?> read(String name) => _storage.read(key: name);

  @override
  Future<void> write(String name, String value) =>
      _storage.write(key: name, value: value);

  @override
  Future<void> delete(String name) => _storage.delete(key: name);
}

/// 메모리에만 둔다 (데모, 테스트, 쿠키를 브라우저가 맡는 웹)
class MemoryCookieStore implements CookieStore {
  final _values = <String, String>{};

  @override
  Future<String?> read(String name) async => _values[name];

  @override
  Future<void> write(String name, String value) async => _values[name] = value;

  @override
  Future<void> delete(String name) async => _values.remove(name);
}
