import { Controller, Req, Sse } from '@nestjs/common';
import {
  StudentCouncilOnly,
  type AuthenticatedRequest,
} from '#/auth/session.guard';
import { RealtimeService } from '../providers/realtime.service.ts';

@Controller('/realtime')
export class RealtimeController {
  constructor(private readonly realtime: RealtimeService) {}

  @StudentCouncilOnly()
  @Sse('/')
  stream(@Req() request: AuthenticatedRequest) {
    const { user, expiresAt } = request.authSession;
    return this.realtime.stream(user, expiresAt);
  }
}
