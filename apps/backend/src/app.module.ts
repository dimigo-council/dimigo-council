import {
  Module,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller.ts';
import { AppService } from './app.service.ts';
import { ActivitiesModule } from './activities/activities.module.ts';
import { AuthModule } from './auth/auth.module.ts';
import { DatabaseModule } from './db/database.module.ts';
import { HomeModule } from './home/home.module.ts';
import { InquiriesModule } from './inquiries/inquiries.module.ts';
import { MembersModule } from './members/members.module.ts';
import { SurveysModule } from './surveys/surveys.module.ts';
import { TasksModule } from './tasks/tasks.module.ts';
import { CalendarModule } from './calendar/calendar.module.ts';
import { ChatModule } from './chat/chat.module.ts';
import { FilesModule } from './files/files.module.ts';
import { NotificationsModule } from './notifications/notifications.module.ts';
import { RealtimeModule } from './realtime/realtime.module.ts';
import { RecordsModule } from './records/records.module.ts';
import { SearchModule } from './search/search.module.ts';
import { RequestLoggingMiddleware } from './request-logging.ts';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    AuthModule,
    MembersModule,
    ActivitiesModule,
    TasksModule,
    SurveysModule,
    InquiriesModule,
    HomeModule,
    CalendarModule,
    ChatModule,
    FilesModule,
    NotificationsModule,
    RealtimeModule,
    RecordsModule,
    SearchModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestLoggingMiddleware).forRoutes('*');
  }
}
