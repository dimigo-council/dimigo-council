# 디미고 학생회 모바일 앱

`apps/frontend`(PC 웹)를 휴대폰에 맞게 다시 만든 Flutter 앱이다. 웹과 같은 백엔드 API(`apps/backend`)와
같은 주소 체계(`/activities/24`, `/work/tasks` …)를 쓰고, 디자인은 DIMI UI KIT을 따른다.

## 실행

Flutter 3.50 이상이 필요하다.

```sh
flutter pub get

# 예시 데이터로 둘러보기 (서버 없이)
flutter run --dart-define=DEMO=true

# 개발 서버에 연결 (기본값 https://api-dev.kdmhs.org)
flutter run

# 내 컴퓨터의 백엔드에 연결 (Android 에뮬레이터)
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000
```

데모는 로그인 화면의 버튼으로 학생, 학생회, 관리자 계정에 들어간다. 다른 `@dimigo.hs.kr` 주소를 적으면
회원가입도 해 볼 수 있고, 인증 코드는 `000000`이다.

| `--dart-define` | 뜻                                                                           |
| --------------- | ---------------------------------------------------------------------------- |
| `API_BASE_URL`  | 백엔드 주소. 끝에 `/`를 붙이지 않는다.                                       |
| `WEB_ORIGIN`    | 웹 사이트 주소(`https://…`). 공유 버튼과 Google 로그인에 쓴다. 없으면 둘 다 꺼진다. |
| `DEMO`          | `true`면 서버 대신 앱 안의 예시 데이터를 쓴다.                               |

## 검사와 빌드

```sh
flutter analyze
flutter test
flutter build apk --dart-define=WEB_ORIGIN=https://<웹 주소> -P webHost=<웹 호스트>
```

`test/screens_test.dart`는 모든 화면을 두 가지 크기로 열어 넘치는 글자를 찾는다(PDF 화면 제외).
화면을 추가하면 목록에 넣는다.

## 구조

```
lib/
  app/        라우터, 위아래 탭
  core/       API 클라이언트, 로그인 상태, 날짜 표시
  kit/        DIMI UI KIT 토큰과 공통 위젯 (kit/kit.dart만 가져다 쓴다)
  features/   화면. 기능마다 *_api.dart(데이터)와 *_page.dart(화면)
  demo/       데모와 테스트가 쓰는 메모리 백엔드
tool/         아이콘·약관 생성 스크립트
```

- 데이터 화면은 `AsyncView`로 연다. 무언가를 바꾸는 요청이 성공하면 열려 있는 화면이 스스로 다시 불러온다.
- `*.g.dart`는 고치지 않는다. 아이콘과 약관은 `node tool/gen_assets.mjs`, 앱 아이콘은
  `flutter test tool/render_icons.dart`로 다시 만든다.

## 배포 전에 할 일

- **서명**: 지금 release 빌드는 debug 키로 서명한다(`android/app/build.gradle.kts`).
- **Google 로그인**: Google은 앱 안 웹뷰 로그인을 막아서 바깥 브라우저로 로그인하고 App Link로 돌아온다.
  1. 백엔드가 허용하는 돌아올 주소에 `<WEB_ORIGIN>/google/login/callback`, `<WEB_ORIGIN>/google/signup/callback`이 있어야 한다(웹과 같은 주소).
  2. 웹 서버의 `/.well-known/assetlinks.json`에 앱 패키지 `org.kdmhs.dimigo_council`과 서명 키의 SHA-256을 올린다.
  3. `WEB_ORIGIN`과 `webHost`를 함께 넣어 빌드한다.
- **iOS**: Mac에서 아직 빌드해 보지 않았다. Google 로그인에는 Associated Domains(`applinks:`) 설정이 더 필요하다.
- **활동 기록**: 웹처럼 아직 API가 없어 앱에 넣은 PDF를 보여준다(`lib/features/records/records_api.dart`).
