import { Module } from '@nestjs/common';
import { CalendarController } from './controllers/calendar.controller.ts';
import { CalendarService } from './providers/calendar.service.ts';

@Module({
  controllers: [CalendarController],
  providers: [CalendarService],
  exports: [CalendarService],
})
export class CalendarModule {}
