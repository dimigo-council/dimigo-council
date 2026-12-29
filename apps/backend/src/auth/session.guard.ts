import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { jwtVerify } from 'jose';
import { RateLimiter } from '#/common/rate-limiter';
import { isAdmin, isCouncil, isRosterAdmin } from '#/common/viewer';
import { accessTokenKey, TOKEN_ISSUER } from './helpers/access-token.ts';
import { authUserSchema, type AuthUser } from './auth-user.ts';

const MAX_REQUESTS_PER_MINUTE = 300;

export const Public = () => SetMetadata('public', true);
/** 서비스 관리자 only. */
export const AdminOnly = () => SetMetadata('adminOnly', true);
/** 목록 관리자 or 서비스 관리자. */
export const RosterAdminOnly = () => SetMetadata('rosterAdminOnly', true);
/** 학생회 or 서비스 관리자. */
export const StudentCouncilOnly = () => SetMetadata('studentCouncilOnly', true);
export const AllowPending = () => SetMetadata('allowPending', true);
export type AuthSession = {
  user: AuthUser;
  sessionId: string;
  /** When the access token expires. */
  expiresAt: Date;
};
export type AuthenticatedRequest = Request & { authSession: AuthSession };
export type ProbablyAuthenticatedRequest = Request &
  Partial<Pick<AuthenticatedRequest, 'authSession'>>;

@Injectable()
export class SessionGuard implements CanActivate {
  private readonly userRequests = new RateLimiter(
    MAX_REQUESTS_PER_MINUTE,
    60 * 1000,
  );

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
          requiredClaims: ['exp'],
        },
      );
      if (
        typeof payload.sub !== 'string' ||
        typeof payload.sid !== 'string' ||
        payload.exp === undefined
      )
        return null;
      const parsed = authUserSchema.safeParse(payload.user);
      if (!parsed.success || parsed.data.id !== payload.sub) return null;
      return {
        sessionId: payload.sid,
        user: parsed.data,
        expiresAt: new Date(payload.exp * 1000),
      };
    } catch {
      return null;
    }
  }

  /** Limits accounts, not IP addresses: the whole school shares one address. */
  private limitRequests(context: ExecutionContext, userId: string): void {
    const retryAfterMs = this.userRequests.retryAfter(userId);
    if (retryAfterMs > 0) {
      context
        .switchToHttp()
        .getResponse<Response>()
        .setHeader('Retry-After', Math.ceil(retryAfterMs / 1000));
      throw new HttpException(
        'Too many requests',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    this.userRequests.record(userId);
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
    // The token decides, without a database read, so a changed permission
    // applies from the next token.
    const session = await this.readToken(token);
    if (!session) throw new UnauthorizedException();
    request.authSession = session;
    // Before the permission check, so refused requests count too.
    this.limitRequests(context, session.user.id);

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
