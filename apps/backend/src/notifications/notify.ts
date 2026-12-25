import { inArray, sql, type SQL } from 'drizzle-orm';
import type { Db } from '#/db/database.service';
import {
  notificationOptOuts,
  notifications,
  users,
  type NotificationFeature,
  type NotificationTarget,
} from '#/db/schema/index';

/** Every 알림 in 기능_명세서.md 5.10 and the feature it belongs to. */
const featureOf = {
  '활동 담당자 지정': '활동',
  '업무 담당자 지정': '업무',
  '업무 검토 요청': '업무',
  '업무 검토 결과': '업무',
  '업무 마감 임박': '업무',
  '설문 시작': '설문',
  '설문 마감 임박': '설문',
  '설문 마감': '설문',
  '질의 답변': '질문과 건의',
  '새 질의': '질문과 건의',
  '질의 담당 부서 지정': '질문과 건의',
  '새 활동 기록': '활동 기록',
  멘션: '채팅',
  '일정 추가': '일정',
  '일정 변경': '일정',
  '일정 취소': '일정',
} as const satisfies Record<string, NotificationFeature>;
export type NotificationType = keyof typeof featureOf;

/** NTF-U1: being made the 담당자 of a task is always notified. */
const ALWAYS_ON: NotificationType = '업무 담당자 지정';

export interface NewNotification {
  type: NotificationType;
  /** User ids, or a condition on the users table. */
  to: string[] | SQL;
  /** Whoever caused it, who is not notified of their own action. */
  actorId?: string | null;
  summary: string;
  target: { type: NotificationTarget; id?: number | string };
}

/** NTF-C1. Pass the transaction that made the change, so both are saved or neither is. */
export async function notify(
  db: Pick<Db, 'execute'>,
  { type, to, actorId, summary, target }: NewNotification,
): Promise<void> {
  if (Array.isArray(to) && to.length === 0) return;
  const feature = featureOf[type];
  const recipients = Array.isArray(to) ? inArray(users.id, to) : to;
  const notActor = actorId ? sql`${users.id} <> ${actorId}` : sql`true`;
  const turnedOn =
    type === ALWAYS_ON
      ? sql`true`
      : sql`NOT EXISTS (
          SELECT 1 FROM ${notificationOptOuts}
          WHERE ${notificationOptOuts.userId} = ${users.id}
            AND ${notificationOptOuts.feature} = ${feature}
        )`;
  await db.execute(sql`
    INSERT INTO ${notifications} (user_id, feature, type, summary, target_type, target_id)
    SELECT ${users.id}, ${feature}, ${type}, ${summary}, ${target.type}, ${
      target.id === undefined ? null : String(target.id)
    }
    FROM ${users}
    WHERE (${recipients}) AND ${notActor} AND ${turnedOn}
  `);
}
