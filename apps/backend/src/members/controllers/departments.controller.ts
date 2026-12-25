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
  Req,
} from '@nestjs/common';
import { validated } from '#/common/validation';
import { ParseRowIdPipe } from '#/common/ids';
import {
  RosterAdminOnly,
  type AuthenticatedRequest,
} from '#/auth/session.guard';
import { departmentDtoSchema, type DepartmentDto } from '../dto/members.dto.ts';
import { DepartmentsService } from '../providers/departments.service.ts';

@Controller('/departments')
export class DepartmentsController {
  constructor(private readonly departments: DepartmentsService) {}

  /** Department names are shown on public activities and inquiries, so every signed-in user can read them. */
  @Get('/')
  list() {
    return this.departments.list();
  }

  @RosterAdminOnly()
  @Post('/')
  create(
    @Body(validated(departmentDtoSchema))
    body: DepartmentDto,
  ) {
    return this.departments.create(body.name);
  }

  @RosterAdminOnly()
  @Patch('/:id')
  rename(
    @Param('id', ParseRowIdPipe) id: number,
    @Body(validated(departmentDtoSchema))
    body: DepartmentDto,
  ) {
    return this.departments.rename(id, body.name);
  }

  @RosterAdminOnly()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('/:id')
  async remove(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ): Promise<void> {
    await this.departments.remove(request.authSession.user, id);
  }
}
