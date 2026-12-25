import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { validated } from '#/common/validation';
import { ParseRowIdPipe } from '#/common/ids';
import {
  StudentCouncilOnly,
  type AuthenticatedRequest,
} from '#/auth/session.guard';
import {
  createTaskDtoSchema,
  reviewDtoSchema,
  reviewRequestDtoSchema,
  taskFilesDtoSchema,
  taskListQuerySchema,
  taskLogDtoSchema,
  updateTaskDtoSchema,
  type CreateTaskDto,
  type ReviewDto,
  type ReviewRequestDto,
  type TaskFilesDto,
  type TaskListQuery,
  type TaskLogDto,
  type UpdateTaskDto,
} from '../dto/tasks.dto.ts';
import { TasksService } from '../providers/tasks.service.ts';

/** 업무 is internal to the council (5.4). */
@StudentCouncilOnly()
@Controller('/tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get('/')
  list(
    @Req() request: AuthenticatedRequest,
    @Query(validated(taskListQuerySchema))
    query: TaskListQuery,
  ) {
    return this.tasks.list(request.authSession.user, query);
  }

  @Get('/:id')
  get(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ) {
    return this.tasks.get(request.authSession.user, id);
  }

  @Post('/')
  create(
    @Req() request: AuthenticatedRequest,
    @Body(validated(createTaskDtoSchema))
    body: CreateTaskDto,
  ) {
    return this.tasks.create(request.authSession.user, body);
  }

  @Patch('/:id')
  update(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Body(validated(updateTaskDtoSchema))
    body: UpdateTaskDto,
  ) {
    return this.tasks.update(request.authSession.user, id, body);
  }

  @Post('/:id/logs')
  addLog(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Body(validated(taskLogDtoSchema))
    body: TaskLogDto,
  ) {
    return this.tasks.addLog(request.authSession.user, id, body);
  }

  /** 담당자 only. */
  @HttpCode(HttpStatus.OK)
  @Post('/:id/review-request')
  requestReview(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Body(validated(reviewRequestDtoSchema))
    body: ReviewRequestDto,
  ) {
    return this.tasks.requestReview(request.authSession.user, id, body);
  }

  /** 검토자 only. */
  @HttpCode(HttpStatus.OK)
  @Post('/:id/review')
  review(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Body(validated(reviewDtoSchema))
    body: ReviewDto,
  ) {
    return this.tasks.review(request.authSession.user, id, body);
  }

  @HttpCode(HttpStatus.OK)
  @Post('/:id/files')
  addFiles(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Body(validated(taskFilesDtoSchema))
    body: TaskFilesDto,
  ) {
    return this.tasks.addFiles(request.authSession.user, id, body.fileIds);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('/:id/files/:fileId')
  async removeFile(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Param('fileId', ParseUUIDPipe) fileId: string,
  ): Promise<void> {
    await this.tasks.removeFile(request.authSession.user, id, fileId);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('/:id')
  async remove(@Param('id', ParseRowIdPipe) id: number): Promise<void> {
    await this.tasks.remove(id);
  }
}
