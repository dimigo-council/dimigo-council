import { Module } from '@nestjs/common';
import { SearchController } from './controllers/search.controller.ts';
import { SearchService } from './providers/search.service.ts';

@Module({
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}
