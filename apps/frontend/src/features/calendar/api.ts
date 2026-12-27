import { api, notFoundAs } from '../../lib/api.ts';
import type { DepartmentRef, PersonRef } from '../../lib/types.ts';

/** 일정 API (백엔드 /calendar, 기능 명세서 5.9). 일정은 서비스 관리자가 API로만 추가한다. */

export interface CalendarItem {
  target: { type: 'task' | 'survey' | 'event'; id: number };
  /** 업무와 설문의 어느 날짜인지 */
  marks: '시작일' | '마감일' | null;
  title: string;
  startsAt: string;
  /** 종일 일정은 마지막 날 다음 0시 */
  endsAt: string;
  allDay: boolean;
}

export interface CalendarEvent {
  id: number;
  title: string;
  description: string;
  location: string | null;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  activity: { id: number; title: string } | null;
  forEveryone: boolean;
  departments: DepartmentRef[];
  members: PersonRef[];
}

/** 처음과 마지막 날을 포함한다. 최대 62일. */
export const getCalendar = (query: {
  from: string;
  to: string;
  department: boolean;
  council: boolean;
}) => api<CalendarItem[]>('/calendar', { query });

export const getEvent = (id: string) =>
  api<CalendarEvent>(`/calendar/events/${encodeURIComponent(id)}`).catch(
    notFoundAs('일정을 찾을 수 없어요.'),
  );

/** 일정을 누르면 여는 화면 */
export function itemPath({ target: { type, id } }: CalendarItem) {
  if (type === 'task') return `/work/tasks/${id}`;
  if (type === 'survey') return `/work/surveys/${id}`;
  return `/work/calendar?event=${id}`;
}

/** 만족도 조사 시작, 안내문 작성 마감 */
export const itemLabel = ({ title, marks }: CalendarItem) =>
  marks ? `${title} ${marks.slice(0, 2)}` : title;
