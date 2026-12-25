import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '#/auth/session.guard';
import { ParseRowIdPipe } from '#/common/ids';
import { validated } from '#/common/validation';
import {
  notificationListQuerySchema,
  preferenceDtoSchema,
  type NotificationListQuery,
  type PreferenceDto,
} from '../dto/notifications.dto.ts';
import { NotificationsService } from '../providers/notifications.service.ts';

/** 알림함과 알림 설정 (5.10) */
@Controller('/notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('/')
  list(
    @Req() request: AuthenticatedRequest,
    @Query(validated(notificationListQuerySchema))
    query: NotificationListQuery,
  ) {
    return this.notifications.list(request.authSession.user, query);
  }

  @Get('/preferences')
  preferences(@Req() request: AuthenticatedRequest) {
    return this.notifications.preferences(request.authSession.user);
  }

  @Patch('/preferences')
  setPreference(
    @Req() request: AuthenticatedRequest,
    @Body(validated(preferenceDtoSchema))
    body: PreferenceDto,
  ) {
    return this.notifications.setPreference(request.authSession.user, body);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Put('/:id/read')
  async markRead(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ): Promise<void> {
    await this.notifications.markRead(request.authSession.user, id);
  }
}
