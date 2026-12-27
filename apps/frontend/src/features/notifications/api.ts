import type { Mode } from '../../app/mode.ts';
import { api, type Page } from '../../lib/api.ts';

/** 알림 API (백엔드 /notifications, 기능 명세서 5.10) */

export type NotificationFeature =
  '활동' | '업무' | '설문' | '질문과 건의' | '활동 기록' | '채팅' | '일정';

interface Target {
  type:
    | 'activity'
    | 'task'
    | 'survey'
    | 'surveyResults'
    | 'inquiry'
    | 'record'
    | 'chatMessage'
    | 'event'
    | 'calendar';
  id: number | string | null;
  /** chatMessage의 채팅방 */
  roomId?: number;
}

export interface Notification {
  id: number;
  feature: NotificationFeature;
  type: string;
  /** 볼 수 있는 권한이 사라졌으면 null */
  summary: string | null;
  target: Target | null;
  read: boolean;
  at: string;
}

export function getNotifications(query: {
  unread?: boolean;
  pageSize: number;
}) {
  return api<Page<Notification> & { unreadCount: number }>('/notifications', {
    query,
  });
}

export const markRead = (id: number) =>
  api<void>(`/notifications/${id}/read`, { method: 'PUT' });

export interface Preference {
  feature: NotificationFeature;
  enabled: boolean;
}

export const getPreferences = () =>
  api<Preference[]>('/notifications/preferences');

export const setPreference = (body: Preference) =>
  api<Preference[]>('/notifications/preferences', { method: 'PATCH', body });

/** 알림을 누르면 여는 화면. 학생회에게만 오는 알림은 방문자 모드에서도 학생회 화면을 연다. */
export function notificationPath(
  { type, target }: Notification,
  mode: Mode,
): string | null {
  if (!target) return null;
  const { id } = target;
  const base = mode === 'council' ? '/work' : '';
  switch (target.type) {
    case 'activity':
      return `/work/activities/${id}`;
    case 'task':
      return `/work/tasks/${id}`;
    case 'survey':
      return `${base}/surveys/${id}`;
    case 'surveyResults':
      return `/work/surveys/${id}/results`;
    case 'inquiry':
      // 내 질의의 답변은 질의를 낸 방문자 화면에서, 나머지는 질의를 처리하는 학생회 화면에서 연다.
      return `${type === '질의 답변' ? '' : '/work'}/inquiries?id=${id}`;
    case 'record':
      return `${base}/records/${encodeURIComponent(String(id))}`;
    case 'chatMessage':
      return `/work/chat/${target.roomId}?message=${id}`;
    case 'event':
      return `/work/calendar?event=${id}`;
    case 'calendar':
      return '/work/calendar';
  }
}
