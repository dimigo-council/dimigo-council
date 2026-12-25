import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import { validated } from '#/common/validation';
import { AdminOnly, StudentCouncilOnly } from '#/auth/session.guard';
import {
  councilDtoSchema,
  memberListQuerySchema,
  membershipDtoSchema,
  userListQuerySchema,
  type CouncilDto,
  type MemberListQuery,
  type MembershipDto,
  type UserListQuery,
} from '../dto/members.dto.ts';
import { MembersService } from '../providers/members.service.ts';

@Controller('/members')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @StudentCouncilOnly()
  @Get('/')
  list(
    @Query(validated(memberListQuerySchema))
    query: MemberListQuery,
  ) {
    return this.members.listMembers(query);
  }

  @AdminOnly()
  @Put('/:userId/department')
  assignDepartment(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body(validated(membershipDtoSchema))
    body: MembershipDto,
  ) {
    return this.members.assignDepartment(userId, body);
  }

  @AdminOnly()
  @Delete('/:userId/department')
  removeFromDepartment(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.members.removeFromDepartment(userId);
  }

  @AdminOnly()
  @Put('/:userId/council')
  setCouncil(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body(validated(councilDtoSchema))
    body: CouncilDto,
  ) {
    return this.members.setCouncil(userId, body.isStudentCouncil);
  }
}

@Controller('/admin/users')
export class AdminUsersController {
  constructor(private readonly members: MembersService) {}

  @AdminOnly()
  @Get('/')
  list(
    @Query(validated(userListQuerySchema))
    query: UserListQuery,
  ) {
    return this.members.listAllUsers(query);
  }
}
