import { Controller, Get, Query, Req } from '@nestjs/common';
import type { AuthenticatedRequest } from '#/auth/session.guard';
import { validated } from '#/common/validation';
import { searchQuerySchema, type SearchQuery } from '../dto/search.dto.ts';
import { SearchService } from '../providers/search.service.ts';

/** 통합 검색 (5.11) */
@Controller('/search')
export class SearchController {
  constructor(private readonly service: SearchService) {}

  @Get('/')
  search(
    @Req() request: AuthenticatedRequest,
    @Query(validated(searchQuerySchema))
    query: SearchQuery,
  ) {
    return this.service.search(request.authSession.user, query);
  }
}
