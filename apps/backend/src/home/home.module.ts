import { Module } from '@nestjs/common';
import { CalendarModule } from '../calendar/calendar.module.ts';
import * as controllers from './controllers/index.ts';
import { HomeService } from './providers/index.ts';

@Module({
  imports: [CalendarModule],
  controllers: Object.values(controllers),
  providers: [HomeService],
})
export class HomeModule {}
