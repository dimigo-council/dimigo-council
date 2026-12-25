import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { validated } from '#/common/validation';
import {
  RosterAdminOnly,
  StudentCouncilOnly,
  type AuthenticatedRequest,
} from '#/auth/session.guard';
import {
  councilDtoSchema,
  memberChangeQuerySchema,
  memberListQuerySchema,
  membershipDtoSchema,
  userListQuerySchema,
  type CouncilDto,
  type MemberChangeQuery,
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

  @RosterAdminOnly()
  @Put('/:userId/department')
  assignDepartment(
    @Req() request: AuthenticatedRequest,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body(validated(membershipDtoSchema))
    body: MembershipDto,
  ) {
    return this.members.assignDepartment(
      request.authSession.user,
      userId,
      body,
    );
  }

  @RosterAdminOnly()
  @Delete('/:userId/department')
  removeFromDepartment(
    @Req() request: AuthenticatedRequest,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.members.removeFromDepartment(request.authSession.user, userId);
  }

  @RosterAdminOnly()
  @Put('/:userId/council')
  setCouncil(
    @Req() request: AuthenticatedRequest,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body(validated(councilDtoSchema))
    body: CouncilDto,
  ) {
    return this.members.setCouncil(
      request.authSession.user,
      userId,
      body.isStudentCouncil,
    );
  }
}

@Controller('/admin/users')
export class AdminUsersController {
  constructor(private readonly members: MembersService) {}

  @RosterAdminOnly()
  @Get('/')
  list(
    @Query(validated(userListQuerySchema))
    query: UserListQuery,
  ) {
    return this.members.listAllUsers(query);
  }
}

@Controller('/admin/member-changes')
export class MemberChangesController {
  constructor(private readonly members: MembersService) {}

  @RosterAdminOnly()
  @Get('/')
  list(
    @Query(validated(memberChangeQuerySchema))
    query: MemberChangeQuery,
  ) {
    return this.members.listChanges(query);
  }
}
