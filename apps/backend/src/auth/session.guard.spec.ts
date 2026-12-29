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
  const response = { setHeader: vi.fn() };
  return {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ExecutionContext;
}

/** Route metadata with one flag set. */
function reflector(flag?: string): Reflector {
  return {
    getAllAndOverride: vi.fn((key: string) => key === flag),
  } as unknown as Reflector;
}

function config(): ConfigService {
  return { getOrThrow: () => secret } as unknown as ConfigService;
}

async function tokenFor(
  claim: Omit<typeof user, 'onboardingCompletedAt'> & {
    onboardingCompletedAt: string | null;
  } = user,
  subject = claim.id,
  lifetime: string | null = '15m',
): Promise<string> {
  const token = new SignJWT({ sid: 'session', user: claim })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(subject)
    .setIssuer('dimigo-council')
    .setAudience('dimigo-council');
  if (lifetime) token.setExpirationTime(lifetime);
  return token.sign(new TextEncoder().encode(secret));
}

describe('SessionGuard', () => {
  it('requires a valid bearer access token', async () => {
    const guard = new SessionGuard(reflector(), config());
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

  it('uses the user in the token', async () => {
    const requestContext = context(`Bearer ${await tokenFor()}`);
    await expect(
      new SessionGuard(reflector(), config()).canActivate(requestContext),
    ).resolves.toBe(true);
    const request = requestContext
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();
    expect(request.authSession).toEqual({
      user: {
        ...user,
        onboardingCompletedAt: new Date(user.onboardingCompletedAt),
        createdAt: new Date(user.createdAt),
      },
      sessionId: 'session',
      expiresAt: expect.any(Date),
    });
  });

  it.each([
    ['expired', '-1s'],
    ['without an expiry', null],
  ])('refuses a token that is %s', async (_name, lifetime) => {
    const token = await tokenFor(user, user.id, lifetime);
    await expect(
      new SessionGuard(reflector(), config()).canActivate(
        context(`Bearer ${token}`),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('limits pending accounts to routes that allow onboarding', async () => {
    const token = await tokenFor({ ...user, onboardingCompletedAt: null });
    await expect(
      new SessionGuard(reflector(), config()).canActivate(
        context(`Bearer ${token}`),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      new SessionGuard(reflector('allowPending'), config()).canActivate(
        context(`Bearer ${token}`),
      ),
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
    const token = await tokenFor({ ...user, permissions });
    const result = new SessionGuard(reflector(flag), config()).canActivate(
      context(`Bearer ${token}`),
    );
    if (allowed) await expect(result).resolves.toBe(true);
    else await expect(result).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('limits each user, counting refused requests', async () => {
    const guard = new SessionGuard(reflector('adminOnly'), config());
    const token = await tokenFor();
    for (let count = 0; count < 300; count += 1)
      await expect(
        guard.canActivate(context(`Bearer ${token}`)),
      ).rejects.toBeInstanceOf(ForbiddenException);

    const limited = context(`Bearer ${token}`);
    await expect(guard.canActivate(limited)).rejects.toMatchObject({
      status: 429,
    });
    expect(limited.switchToHttp().getResponse().setHeader).toHaveBeenCalledWith(
      'Retry-After',
      expect.any(Number),
    );

    const other = await tokenFor({
      ...user,
      id: '00000000-0000-0000-0000-000000000002',
      permissions: Permission.isAdmin,
    });
    await expect(guard.canActivate(context(`Bearer ${other}`))).resolves.toBe(
      true,
    );
  });
});
