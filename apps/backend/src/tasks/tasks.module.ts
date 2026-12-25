import { Module } from '@nestjs/common';
import * as controllers from './controllers/index.ts';
import { TasksReminderService } from './providers/tasks-reminder.service.ts';
import { TasksService } from './providers/index.ts';

@Module({
  controllers: Object.values(controllers),
  providers: [TasksService, TasksReminderService],
  exports: [TasksService],
})
export class TasksModule {}
