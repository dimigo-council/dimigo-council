import { Controller, Get, Param, Query } from '@nestjs/common';
import { validated } from '#/common/validation';
import {
  recordListQuerySchema,
  type RecordListQuery,
} from '../dto/records.dto.ts';
import { RecordsService } from '../providers/records.service.ts';

@Controller('/records')
export class RecordsController {
  constructor(private readonly records: RecordsService) {}

  @Get('/')
  list(
    @Query(validated(recordListQuerySchema))
    query: RecordListQuery,
  ) {
    return this.records.list(query);
  }

  @Get('/:id')
  get(@Param('id') id: string) {
    return this.records.get(id);
  }
}
