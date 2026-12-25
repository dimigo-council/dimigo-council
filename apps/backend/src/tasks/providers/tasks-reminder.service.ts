import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { and, eq, isNotNull, ne, sql } from 'drizzle-orm';
import { addDays, todayInSeoul } from '#/common/dates';
import { DatabaseService } from '#/db/database.service';
import { tasks } from '#/db/schema/index';
import { notify } from '#/notifications/notify';

@Injectable()
export class TasksReminderService {
  constructor(private readonly database: DatabaseService) {}

  /** Tells the 담당자 when an unfinished task has one day left. A new 마감일 is notified again. */
  @Cron('0 * * * * *', { waitForCompletion: true })
  async remindDueTomorrow(): Promise<void> {
    const tomorrow = addDays(todayInSeoul(), 1);
    await this.database.db.transaction(async (tx) => {
      const due = await tx
        .update(tasks)
        .set({ dueNotifiedFor: tomorrow, updatedAt: sql`${tasks.updatedAt}` })
        .where(
          and(
            eq(tasks.dueAt, tomorrow),
            ne(tasks.status, '완료'),
            isNotNull(tasks.assigneeId),
            sql`${tasks.dueNotifiedFor} IS DISTINCT FROM ${tomorrow}`,
          ),
        )
        .returning({
          id: tasks.id,
          title: tasks.title,
          assigneeId: tasks.assigneeId,
        });
      for (const task of due)
        await notify(tx, {
          type: '업무 마감 임박',
          to: [task.assigneeId!],
          summary: `‘${task.title}’ 업무의 마감일이 하루 남았어요.`,
          target: { type: 'task', id: task.id },
        });
    });
  }
}
