import { Global, Module } from '@nestjs/common';
import { RealtimeController } from './controllers/realtime.controller.ts';
import { RealtimeService } from './providers/realtime.service.ts';

@Global()
@Module({
  controllers: [RealtimeController],
  providers: [RealtimeService],
  exports: [RealtimeService],
})
export class RealtimeModule {}
