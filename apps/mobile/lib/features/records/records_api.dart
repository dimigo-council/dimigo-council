import '../../core/api_error.dart';

/// 활동 기록: 사이트 관리자가 정적 파일로 배포한 공개 PDF. 작성·검토·승인 흐름은 없다.
class ActivityRecord {
  const ActivityRecord(this.id, this.title, this.publishedAt, this.asset);

  final String id;
  final String title;
  final DateTime publishedAt;

  /// 앱에 담은 PDF
  final String asset;
}

const _sample = 'assets/records/sample.pdf';

/// TODO: 배포 방식이 정해지면 목록을 정적 JSON(예: /records/index.json)에서 읽도록 바꾼다.
/// 지금은 웹(features/records/mockData.ts)과 같은 예시 목록이다.
final _records = [
  ActivityRecord('r8', '디미체전 운영 결과', DateTime(2026, 11, 13), _sample),
  ActivityRecord('r7', '11월 학생회 회의록', DateTime(2026, 11, 7), _sample),
  ActivityRecord('r6', '10월 급식 만족도 조사 결과', DateTime(2026, 11, 5), _sample),
  ActivityRecord('r4', '화장실 핸드타월 비치량 확대 중간 점검', DateTime(2026, 11, 4), _sample),
  ActivityRecord('r5', '예술제 운영 계획', DateTime(2026, 11, 4), _sample),
  ActivityRecord('r3', '대화형 공부 공간 조성 결과', DateTime(2026, 11, 3), _sample),
  ActivityRecord('r2', '학생회 SNS 운영 방향 개선 결과', DateTime(2026, 10, 30), _sample),
  ActivityRecord('r1', '2학기 학생회 예산 집행 내역', DateTime(2026, 10, 28), _sample),
];

Future<List<ActivityRecord>> listRecords() async => _records;

Future<ActivityRecord> getRecord(String id) async => _records.firstWhere(
  (record) => record.id == id,
  orElse: () => throw const NotFoundException('활동 기록을 찾을 수 없습니다.'),
);
