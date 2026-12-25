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
import { validated } from '#/common/validation';
import { ParseRowIdPipe } from '#/common/ids';
import {
  StudentCouncilOnly,
  type AuthenticatedRequest,
} from '#/auth/session.guard';
import {
  acceptingDtoSchema,
  surveyDraftDtoSchema,
  surveyListQuerySchema,
  surveyResponseDtoSchema,
  type AcceptingDto,
  type SurveyDraftDto,
  type SurveyListQuery,
  type SurveyResponseDto,
} from '../dto/surveys.dto.ts';
import { SurveysService } from '../providers/surveys.service.ts';

@Controller('/surveys')
export class SurveysController {
  constructor(private readonly surveys: SurveysService) {}

  @Get('/')
  list(
    @Req() request: AuthenticatedRequest,
    @Query(validated(surveyListQuerySchema))
    query: SurveyListQuery,
  ) {
    return this.surveys.list(request.authSession.user, query);
  }

  @StudentCouncilOnly()
  @Get('/drafts/latest')
  latestDraft(@Req() request: AuthenticatedRequest) {
    return this.surveys.latestDraft(request.authSession.user);
  }

  @Get('/:id')
  get(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ) {
    return this.surveys.get(request.authSession.user, id);
  }

  @StudentCouncilOnly()
  @Post('/')
  create(
    @Req() request: AuthenticatedRequest,
    @Body(validated(surveyDraftDtoSchema))
    body: SurveyDraftDto,
  ) {
    return this.surveys.create(request.authSession.user, body);
  }

  @StudentCouncilOnly()
  @Patch('/:id')
  update(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Body(validated(surveyDraftDtoSchema))
    body: SurveyDraftDto,
  ) {
    return this.surveys.update(request.authSession.user, id, body);
  }

  @StudentCouncilOnly()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('/:id')
  async remove(@Param('id', ParseRowIdPipe) id: number): Promise<void> {
    await this.surveys.remove(id);
  }

  @StudentCouncilOnly()
  @HttpCode(HttpStatus.OK)
  @Post('/:id/publish')
  publish(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ) {
    return this.surveys.publish(request.authSession.user, id);
  }

  @StudentCouncilOnly()
  @HttpCode(HttpStatus.OK)
  @Post('/:id/unpublish')
  unpublish(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ) {
    return this.surveys.unpublish(request.authSession.user, id);
  }

  @StudentCouncilOnly()
  @Patch('/:id/accepting')
  setAccepting(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Body(validated(acceptingDtoSchema))
    body: AcceptingDto,
  ) {
    return this.surveys.setAccepting(
      request.authSession.user,
      id,
      body.accepting,
    );
  }

  /** Visitors and council members respond the same way (SRV-C3). */
  @Post('/:id/responses')
  respond(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
    @Body(validated(surveyResponseDtoSchema))
    body: SurveyResponseDto,
  ) {
    return this.surveys.respond(request.authSession.user, id, body);
  }

  @StudentCouncilOnly()
  @Get('/:id/results')
  results(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseRowIdPipe) id: number,
  ) {
    return this.surveys.results(request.authSession.user, id);
  }
}
