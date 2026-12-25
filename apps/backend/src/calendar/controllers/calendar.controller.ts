import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  AdminOnly,
  StudentCouncilOnly,
  type AuthenticatedRequest,
} from '#/auth/session.guard';
import { ParseRowIdPipe } from '#/common/ids';
import { validated } from '#/common/validation';
import {
  calendarQuerySchema,
  createEventDtoSchema,
  updateEventDtoSchema,
  type CalendarQuery,
  type CreateEventDto,
  type UpdateEventDto,
} from '../dto/calendar.dto.ts';
import { CalendarService } from '../providers/calendar.service.ts';

/** 일정 (5.9). Only the 서비스 관리자 adds and changes events, through the API. */
@Controller('/calendar')
export class CalendarController {
  constructor(private readonly calendar: CalendarService) {}

  @StudentCouncilOnly()
  @Get('/')
  list(
    @Req() request: AuthenticatedRequest,
    @Query(validated(calendarQuerySchema))
    query: CalendarQuery,
  ) {
    return this.calendar.list(request.authSession.user, query);
  }

  @StudentCouncilOnly()
  @Get('/events/:id')
  get(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ) {
    return this.calendar.get(request.authSession.user, id);
  }

  @AdminOnly()
  @Post('/events')
  create(
    @Req() request: AuthenticatedRequest,
    @Body(validated(createEventDtoSchema))
    body: CreateEventDto,
  ) {
    return this.calendar.create(request.authSession.user, body);
  }

  @AdminOnly()
  @Patch('/events/:id')
  update(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Body(validated(updateEventDtoSchema))
    body: UpdateEventDto,
  ) {
    return this.calendar.update(request.authSession.user, id, body);
  }

  @AdminOnly()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('/events/:id')
  async remove(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ): Promise<void> {
    await this.calendar.remove(request.authSession.user, id);
  }
}
