import {
  ForbiddenException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { SignJWT } from 'jose';
import { vi } from 'vitest';
import { Permission } from '../db/schema/index.ts';
import type { UserService } from './providers/user.service.ts';
import { SessionGuard, type AuthenticatedRequest } from './session.guard.ts';

const secret = 'a'.repeat(32);
const user = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'student@dimigo.hs.kr',
  permissions: 0,
  name: 'Student',
  pictureUrl: null,
  grade: 2,
  class: 3,
  gender: null,
  onboardingCompletedAt: new Date().toISOString(),
  createdAt: new Date().toISOString(),
};

function context(authorization?: string): ExecutionContext {
  const request = { headers: { authorization } };
  return {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

/** Route metadata with one flag set. */
function reflector(flag?: string): Reflector {
  return {
    getAllAndOverride: vi.fn((key: string) => key === flag),
  } as unknown as Reflector;
}

/** The user as the database has them now. */
function stored(changes: object | null = {}): UserService {
  return {
    find: async () => changes && { ...user, ...changes },
  } as unknown as UserService;
}

function config(): ConfigService {
  return { getOrThrow: () => secret } as unknown as ConfigService;
}

async function tokenFor(
  claim: Omit<typeof user, 'onboardingCompletedAt'> & {
    onboardingCompletedAt: string | null;
  } = user,
  subject = claim.id,
): Promise<string> {
  return new SignJWT({ sid: 'session', user: claim })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(subject)
    .setIssuer('dimigo-council')
    .setAudience('dimigo-council')
    .setExpirationTime('15m')
    .sign(new TextEncoder().encode(secret));
}

describe('SessionGuard', () => {
  it('requires a valid bearer access token', async () => {
    const guard = new SessionGuard(reflector(), config(), stored());
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(
      guard.canActivate(context('Basic token')),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      guard.canActivate(context('Bearer not-a-jwt')),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      guard.canActivate(context(`Bearer ${await tokenFor(user, 'other')}`)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('uses the user in the database, not the one in the token', async () => {
    const requestContext = context(`Bearer ${await tokenFor()}`);
    await expect(
      new SessionGuard(
        reflector(),
        config(),
        stored({ name: 'New name' }),
      ).canActivate(requestContext),
    ).resolves.toBe(true);
    const request = requestContext
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();
    expect(request.authSession).toEqual({
      user: { ...user, name: 'New name' },
      sessionId: 'session',
    });
    await expect(
      new SessionGuard(reflector(), config(), stored(null)).canActivate(
        context(`Bearer ${await tokenFor()}`),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('limits pending accounts to routes that allow onboarding', async () => {
    const token = await tokenFor({ ...user, onboardingCompletedAt: null });
    const pending = stored({ onboardingCompletedAt: null });
    await expect(
      new SessionGuard(reflector(), config(), pending).canActivate(
        context(`Bearer ${token}`),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      new SessionGuard(
        reflector('allowPending'),
        config(),
        pending,
      ).canActivate(context(`Bearer ${token}`)),
    ).resolves.toBe(true);
  });

  it.each([
    ['adminOnly', Permission.isAdmin, true],
    ['adminOnly', Permission.isRosterAdmin, false],
    ['adminOnly', Permission.isStudentCouncil, false],
    ['rosterAdminOnly', Permission.isRosterAdmin, true],
    ['rosterAdminOnly', Permission.isAdmin, true],
    ['rosterAdminOnly', Permission.isStudentCouncil, false],
    ['studentCouncilOnly', Permission.isStudentCouncil, true],
    ['studentCouncilOnly', Permission.isAdmin, true],
    ['studentCouncilOnly', Permission.isRosterAdmin, false],
    ['studentCouncilOnly', 0, false],
  ])('%s with permissions %i: %s', async (flag, permissions, allowed) => {
    const result = new SessionGuard(
      reflector(flag),
      config(),
      stored({ permissions }),
    ).canActivate(context(`Bearer ${await tokenFor()}`));
    if (allowed) await expect(result).resolves.toBe(true);
    else await expect(result).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a revoked permission the token still carries', async () => {
    const token = await tokenFor({
      ...user,
      permissions: Permission.isStudentCouncil,
    });
    await expect(
      new SessionGuard(
        reflector('studentCouncilOnly'),
        config(),
        stored({ permissions: 0 }),
      ).canActivate(context(`Bearer ${token}`)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
