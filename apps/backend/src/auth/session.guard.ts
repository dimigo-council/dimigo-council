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
import { isAdmin, isCouncil, isRosterAdmin } from '#/common/viewer';
import { accessTokenKey, TOKEN_ISSUER } from './helpers/access-token.ts';
import { authUserSchema, type AuthUser } from './auth-user.ts';
import { UserService } from './providers/user.service.ts';

export const Public = () => SetMetadata('public', true);
/** 서비스 관리자 only. */
export const AdminOnly = () => SetMetadata('adminOnly', true);
/** 목록 관리자 or 서비스 관리자. */
export const RosterAdminOnly = () => SetMetadata('rosterAdminOnly', true);
/** 학생회 or 서비스 관리자. */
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
    private readonly users: UserService,
  ) {}

  /** Reads a route decorator's flag from the handler, then its controller. */
  private hasMetadata(context: ExecutionContext, key: string): boolean {
    return !!this.reflector.getAllAndOverride<boolean>(key, [
      context.getHandler(),
      context.getClass(),
    ]);
  }

  /** What a valid access token says: its session and the user it was issued to. */
  private async readToken(accessToken: string): Promise<AuthSession | null> {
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
    const claims = await this.readToken(token);
    if (!claims) throw new UnauthorizedException();
    // The database decides, not the token, so a revoked permission stops working at once.
    const user = await this.users.find(claims.user.id);
    if (!user) throw new UnauthorizedException();
    const session = { sessionId: claims.sessionId, user };
    request.authSession = session;

    // permission check
    if (this.hasMetadata(context, 'adminOnly') && !isAdmin(session.user))
      throw new ForbiddenException();
    if (
      this.hasMetadata(context, 'rosterAdminOnly') &&
      !isRosterAdmin(session.user)
    )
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
