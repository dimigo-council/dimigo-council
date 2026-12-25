import { Module } from '@nestjs/common';
import * as controllers from './controllers/index.ts';
import { SurveysReminderService } from './providers/surveys-reminder.service.ts';
import { SurveysService } from './providers/index.ts';

@Module({
  controllers: Object.values(controllers),
  providers: [SurveysService, SurveysReminderService],
  exports: [SurveysService],
})
export class SurveysModule {}
