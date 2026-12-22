/// 날짜와 조사 표시. 서버의 ISO 시각은 기기 시간대로 바꿔 보여준다.
library;

String _pad(int n) => '$n'.padLeft(2, '0');

DateTime parseDate(String iso) => DateTime.parse(iso).toLocal();

/// 10.12
String shortDate(DateTime date) => '${_pad(date.month)}.${_pad(date.day)}';

/// 2026.10.12
String fullDate(DateTime date) => '${date.year}.${shortDate(date)}';

/// 2026-10-12 (서버에 보내는 날짜)
String isoDay(DateTime date) =>
    '${date.year}-${_pad(date.month)}-${_pad(date.day)}';

/// 시각을 뺀 날짜
DateTime dayOf(DateTime date) => DateTime(date.year, date.month, date.day);

/// 날짜만 비교한 차이. [to]가 뒤면 양수.
int dayDiff(DateTime from, DateTime to) => DateTime.utc(
  to.year,
  to.month,
  to.day,
).difference(DateTime.utc(from.year, from.month, from.day)).inDays;

/// 받침에 맞춰 "이/가"를 붙인다. (박성현이, 문세희가)
String withIGa(String word) {
  if (word.isEmpty) return word;
  final code = word.codeUnitAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return '$word이';
  return code % 28 == 0 ? '$word가' : '$word이';
}

/// 0.553 → 55%
String percent(double ratio) => '${(ratio * 100).round()}%';

/// 활동 번호 표시: 24 → #024
String activityNo(int id) => '#${'$id'.padLeft(3, '0')}';
