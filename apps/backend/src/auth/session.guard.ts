import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { jwtVerify } from 'jose';
import { isAdmin, isCouncil } from '#/common/viewer';
import { accessTokenKey, TOKEN_ISSUER } from './helpers/access-token.ts';
import { authUserSchema, type AuthUser } from './auth-user.ts';

export const Public = () => SetMetadata('public', true);
export const AdminOnly = () => SetMetadata('adminOnly', true);
/** Requires the isStudentCouncil bit. The admin bit alone does not pass. */
export const StudentCouncilOnly = () => SetMetadata('studentCouncilOnly', true);
export const AllowPending = () => SetMetadata('allowPending', true);
export type AuthSession = { user: AuthUser; sessionId: string };
export type AuthenticatedRequest = Request & { authSession: AuthSession };
export type ProbablyAuthenticatedRequest = Request &
  Partial<Pick<AuthenticatedRequest, 'authSession'>>;

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
  ) {}

  /** Reads a route decorator's flag from the handler, then its controller. */
  private hasMetadata(context: ExecutionContext, key: string): boolean {
    return !!this.reflector.getAllAndOverride<boolean>(key, [
      context.getHandler(),
      context.getClass(),
    ]);
  }

  private async getSession(accessToken: string): Promise<AuthSession | null> {
    try {
      const { payload } = await jwtVerify(
        accessToken,
        accessTokenKey(this.config),
        {
          issuer: TOKEN_ISSUER,
          audience: TOKEN_ISSUER,
          algorithms: ['HS256'],
        },
      );
      if (typeof payload.sub !== 'string' || typeof payload.sid !== 'string')
        return null;
      const parsed = authUserSchema.safeParse(payload.user);
      if (!parsed.success || parsed.data.id !== payload.sub) return null;
      return {
        sessionId: payload.sid,
        user: parsed.data,
      };
    } catch {
      return null;
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.hasMetadata(context, 'public')) return true;

    // authenticate
    const request = context
      .switchToHttp()
      .getRequest<ProbablyAuthenticatedRequest>();
    const authorization = request.headers.authorization;
    if (!authorization || !authorization.startsWith('Bearer '))
      throw new UnauthorizedException();
    const token = authorization.slice('Bearer '.length);
    const session = await this.getSession(token);
    if (!session) throw new UnauthorizedException();
    request.authSession = session;

    // permission check
    if (this.hasMetadata(context, 'adminOnly') && !isAdmin(session.user))
      throw new ForbiddenException();
    if (
      this.hasMetadata(context, 'studentCouncilOnly') &&
      !isCouncil(session.user)
    )
      throw new ForbiddenException();
    if (
      !session.user.onboardingCompletedAt &&
      !this.hasMetadata(context, 'allowPending')
    )
      throw new ForbiddenException('Complete onboarding first');

    return true;
  }
}
