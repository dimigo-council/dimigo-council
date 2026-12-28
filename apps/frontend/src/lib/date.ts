/** 날짜는 모두 서울 달력으로 다룬다. 서버도 같은 기준으로 센다. */

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
const pad = (n: number) => String(n).padStart(2, '0');

/** 시각(ISO)이나 날짜(YYYY-MM-DD). 날짜는 서울 0시로 본다. */
type DateValue = string | number | Date;

function instant(value: DateValue) {
  if (typeof value === 'string' && value.length === 10)
    return startOfDay(value);
  return new Date(value);
}

/** UTC로 읽으면 서울 시각이 나오는 Date */
const seoul = (value: DateValue) =>
  new Date(instant(value).getTime() + 9 * HOUR);

/** 그날 0시 (서울) */
export const startOfDay = (day: string) => new Date(`${day}T00:00:00+09:00`);

/** YYYY-MM-DD */
export function toDay(value: DateValue) {
  return seoul(value).toISOString().slice(0, 10);
}

/** YYYY-MM-DDTHH:MM (서울). 날짜·시간 입력칸의 값이다. */
export const toDateTime = (value: DateValue) =>
  seoul(value).toISOString().slice(0, 16);

/** 날짜·시간 입력칸의 값이 가리키는 시각 (ISO) */
export const fromDateTime = (value: string) =>
  new Date(`${value}:00+09:00`).toISOString();

export const today = () => toDay(Date.now());

export function addDays(day: string, days: number) {
  return toDay(startOfDay(day).getTime() + days * DAY);
}

/** 날짜 차이. to가 from보다 뒤면 양수. */
export function dayDiff(from: DateValue, to: DateValue) {
  const at = (value: DateValue) => startOfDay(toDay(value)).getTime();
  return Math.round((at(to) - at(from)) / DAY);
}

/** 0: 일요일 … 6: 토요일 */
export const weekdayOf = (value: DateValue) => seoul(value).getUTCDay();
export const weekdayName = (value: DateValue) => weekdays[weekdayOf(value)];

/** 11.05 */
export function formatShortDate(value: DateValue) {
  const date = seoul(value);
  return `${pad(date.getUTCMonth() + 1)}.${pad(date.getUTCDate())}`;
}

/** 2026.11.05 */
export function formatFullDate(value: DateValue) {
  return toDay(value).replaceAll('-', '.');
}

/** 2026년 11월 */
export function formatMonth(value: DateValue) {
  const date = seoul(value);
  return `${date.getUTCFullYear()}년 ${date.getUTCMonth() + 1}월`;
}

/** 2026년 11월 5일 */
export function formatLongDate(value: DateValue) {
  return `${formatMonth(value)} ${seoul(value).getUTCDate()}일`;
}

/** 오후 4:30 */
export function formatTime(value: DateValue) {
  const date = seoul(value);
  const hour = date.getUTCHours();
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}:${pad(date.getUTCMinutes())}`;
}

/** 11.05 오후 3:20 */
export function formatDateTime(value: DateValue) {
  return `${formatShortDate(value)} ${formatTime(value)}`;
}

/** 목록의 시각: 오늘이면 오후 5:20, 어제, 그 전은 11.03 */
export function formatRecent(value: DateValue) {
  const days = dayDiff(value, Date.now());
  if (days <= 0) return formatTime(value);
  return days === 1 ? '어제' : formatShortDate(value);
}

/** 알림의 시각: 방금 전, 30분 전, 3시간 전, 어제, 11.03 */
export function formatAgo(value: DateValue) {
  const minutes = Math.floor((Date.now() - instant(value).getTime()) / 60_000);
  if (minutes < 1) return '방금 전';
  if (minutes < 60) return `${minutes}분 전`;
  const days = dayDiff(value, Date.now());
  if (days <= 0) return `${Math.floor(minutes / 60)}시간 전`;
  return days === 1 ? '어제' : formatShortDate(value);
}

/** 일정의 시간: 11월 10일 화요일 오후 4:30 – 5:20. 종일 일정의 끝은 마지막 날 다음 0시다. */
export function formatEventTime(event: {
  startsAt: string;
  endsAt: string;
  allDay: boolean;
}) {
  const { startsAt, endsAt, allDay } = event;
  const day = (value: DateValue) => {
    const date = seoul(value);
    return `${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일 ${weekdayName(value)}요일`;
  };
  const last = allDay ? new Date(instant(endsAt).getTime() - 1) : endsAt;
  if (allDay)
    return toDay(startsAt) === toDay(last)
      ? `${day(startsAt)} 종일`
      : `${day(startsAt)} – ${day(last)}`;
  if (toDay(startsAt) !== toDay(endsAt))
    return `${day(startsAt)} ${formatTime(startsAt)} – ${day(endsAt)} ${formatTime(endsAt)}`;
  return `${day(startsAt)} ${formatTimeRange(startsAt, endsAt)}`;
}

/** 오후 4:30 – 5:20. 오전·오후가 바뀌면 뒤에도 적는다. */
export function formatTimeRange(startsAt: DateValue, endsAt: DateValue) {
  const start = formatTime(startsAt);
  const end = formatTime(endsAt);
  if (start === end) return start;
  return `${start} – ${start.slice(0, 2) === end.slice(0, 2) ? end.slice(3) : end}`;
}

/** 서울 하루 안에서 지난 시간 (0–24) */
export function hourOf(value: DateValue) {
  const date = seoul(value);
  return date.getUTCHours() + date.getUTCMinutes() / 60;
}
