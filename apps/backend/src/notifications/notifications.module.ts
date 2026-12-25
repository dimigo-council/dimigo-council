import { Module } from '@nestjs/common';
import { NotificationsController } from './controllers/notifications.controller.ts';
import { NotificationsService } from './providers/notifications.service.ts';

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService],
})
export class NotificationsModule {}
