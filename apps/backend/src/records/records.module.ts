import { Module } from '@nestjs/common';
import { RecordsController } from './controllers/records.controller.ts';
import { RecordsService } from './providers/records.service.ts';

@Module({
  controllers: [RecordsController],
  providers: [RecordsService],
})
export class RecordsModule {}
