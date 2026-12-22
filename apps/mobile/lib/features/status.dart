import '../kit/badge.dart';

/// KIT 상태 매핑: 상태 이름 → 배지 색 (웹의 statusTone과 같다)

BadgeTone activityTone(String status) => switch (status) {
  '추진 중' => BadgeTone.accent,
  '완료' => BadgeTone.info,
  '보류' => BadgeTone.negative,
  _ => BadgeTone.grayscale,
};

BadgeTone inquiryTone(String status) => switch (status) {
  '답변 완료' => BadgeTone.accent,
  '처리 완료' => BadgeTone.info,
  '반려' => BadgeTone.negative,
  _ => BadgeTone.grayscale,
};

BadgeTone taskTone(String status) => switch (status) {
  '진행 중' => BadgeTone.accent,
  '검토 요청' || '완료' => BadgeTone.info,
  _ => BadgeTone.grayscale,
};

/// 학생회 화면이면 /work를 붙인다.
String basePath(bool council, String path) => council ? '/work$path' : path;
