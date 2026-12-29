import { createHash } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { PgDialect } from 'drizzle-orm/pg-core';
import { decodeJwt } from 'jose';
import * as oidc from 'openid-client';
import { vi } from 'vitest';
import { DatabaseService } from '#/db/database.service';
import { EmailCodeService } from './email-code.service.ts';
import { AuthService } from './auth.service.ts';

function mockGoogleLookup(
  results: Array<Array<{ id: string; googleSub: string | null }>>,
) {
  const limit = vi.fn();
  for (const result of results) limit.mockResolvedValueOnce(result);
  const where = vi.fn().mockReturnValue({ limit });
  const returning = vi.fn().mockResolvedValue([{ id: 'student-id' }]);
  const updateWhere = vi.fn().mockReturnValue({ returning });
  const set = vi.fn().mockReturnValue({ where: updateWhere });
  const db = {
    select: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({ where }),
    }),
    update: vi.fn().mockReturnValue({ set }),
  };
  const service = new AuthService(
    { db } as unknown as DatabaseService,
    {} as ConfigService,
    {} as EmailCodeService,
  );
  return { service, db, where, set, updateWhere, returning };
}

describe('AuthService Google account lookup', () => {
  const dialect = new PgDialect();

  it('finds an already linked account by subject after its email changes', async () => {
    const linkedUser = { id: 'student-id', googleSub: 'google-user-123' };
    const { service, db, where } = mockGoogleLookup([[linkedUser]]);

    await expect(
      service['findGoogleUser']('new-address@dimigo.hs.kr', 'google-user-123'),
    ).resolves.toBe(linkedUser);
    expect(where).toHaveBeenCalledTimes(1);
    expect(dialect.sqlToQuery(where.mock.calls[0][0]).sql).toContain(
      '"google_sub"',
    );
    expect(db.update).not.toHaveBeenCalled();
  });

  it('links an email account only when no subject is linked yet', async () => {
    const unlinkedUser = { id: 'student-id', googleSub: null };
    const { service, where, set, updateWhere } = mockGoogleLookup([
      [],
      [unlinkedUser],
    ]);

    await expect(
      service['findGoogleUser']('student@dimigo.hs.kr', 'google-user-123'),
    ).resolves.toBe(unlinkedUser);
    expect(where).toHaveBeenCalledTimes(2);
    expect(dialect.sqlToQuery(where.mock.calls[0][0]).sql).toContain(
      '"google_sub"',
    );
    expect(dialect.sqlToQuery(where.mock.calls[1][0]).sql).toContain('"email"');
    expect(set).toHaveBeenCalledWith({ googleSub: 'google-user-123' });
    expect(dialect.sqlToQuery(updateWhere.mock.calls[0][0]).sql).toContain(
      '"google_sub" is null',
    );
  });

  it('creates an account when the email has none', async () => {
    const { service, db } = mockGoogleLookup([[], []]);
    const returning = vi.fn().mockResolvedValue([{ id: 'new-id' }]);
    const values = vi.fn().mockReturnValue({
      onConflictDoNothing: () => ({ returning }),
    });
    Object.assign(db, { insert: () => ({ values }) });

    await expect(
      service['findGoogleUser']('student@dimigo.hs.kr', 'google-user-123'),
    ).resolves.toEqual({ id: 'new-id' });
    expect(values).toHaveBeenCalledWith({
      email: 'student@dimigo.hs.kr',
      googleSub: 'google-user-123',
    });
  });

  it('rejects an email account linked to another subject', async () => {
    const { service, db } = mockGoogleLookup([
      [],
      [{ id: 'student-id', googleSub: 'another-google-user' }],
    ]);

    await expect(
      service['findGoogleUser']('student@dimigo.hs.kr', 'google-user-123'),
    ).rejects.toThrow('Account is not registered');
    expect(db.update).not.toHaveBeenCalled();
  });
});

describe('AuthService tokens', () => {
  it('signs an updated user snapshot for the existing session after onboarding', async () => {
    const userId = '00000000-0000-0000-0000-000000000001';
    const sessionId = '00000000-0000-0000-0000-000000000002';
    const updatedUser = {
      id: userId,
      email: 'student@dimigo.hs.kr',
      permissions: 0,
      name: 'Student',
      pictureUrl: null,
      grade: 2,
      class: 3,
      gender: null,
      onboardingCompletedAt: new Date(),
      createdAt: new Date(),
    };
    const db = {
      update: vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([updatedUser]),
          }),
        }),
      }),
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([updatedUser]),
          }),
        }),
      }),
    };
    const service = new AuthService(
      { db } as unknown as DatabaseService,
      {
        get: () => undefined,
        getOrThrow: () => 'a'.repeat(32),
      } as unknown as ConfigService,
      {} as EmailCodeService,
    );

    const result = await service.completeOnboarding(userId, sessionId, {
      name: 'Student',
      grade: 2,
      class: 3,
    });

    expect(result).toMatchObject({
      user: updatedUser,
      tokenType: 'Bearer',
      expiresIn: 900,
    });
    expect(decodeJwt(result.accessToken)).toMatchObject({
      sub: userId,
      sid: sessionId,
      user: {
        ...updatedUser,
        onboardingCompletedAt: updatedUser.onboardingCompletedAt.toISOString(),
        createdAt: updatedUser.createdAt.toISOString(),
      },
    });
  });

  it('rotates a hashed refresh token and signs the user snapshot', async () => {
    const userId = '00000000-0000-0000-0000-000000000001';
    const sessionId = '00000000-0000-0000-0000-000000000002';
    const user = {
      id: userId,
      email: 'student@dimigo.hs.kr',
      permissions: 0,
      name: 'Student',
      pictureUrl: null,
      grade: 2,
      class: 3,
      gender: null,
      onboardingCompletedAt: new Date(),
      createdAt: new Date(),
    };
    let storedHash = '';
    const db = {
      update: vi.fn().mockReturnValue({
        set: vi.fn().mockImplementation((values: { tokenHash: string }) => {
          storedHash = values.tokenHash;
          return {
            where: vi.fn().mockReturnValue({
              returning: vi.fn().mockResolvedValue([
                {
                  id: sessionId,
                  userId,
                  expiresAt: new Date(Date.now() + 60_000),
                },
              ]),
            }),
          };
        }),
      }),
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([user]),
          }),
        }),
      }),
    };
    const config = {
      get: () => undefined,
      getOrThrow: (key: string) => {
        if (key === 'ACCESS_TOKEN_SECRET') return 'a'.repeat(32);
        throw new Error(`Unexpected config: ${key}`);
      },
    };
    const service = new AuthService(
      { db } as unknown as DatabaseService,
      config as unknown as ConfigService,
      {} as EmailCodeService,
    );

    const tokens = await service.refresh('old-refresh-token');
    expect(tokens.refreshToken).not.toBe('old-refresh-token');
    expect(storedHash).toBe(
      createHash('sha256').update(tokens.refreshToken).digest('hex'),
    );
    expect(storedHash).not.toBe(tokens.refreshToken);
    expect(tokens.expiresIn).toBe(900);
    expect(tokens.refreshMaxAge).toBeGreaterThan(0);
    expect(tokens.refreshMaxAge).toBeLessThanOrEqual(60_000);
    expect(decodeJwt(tokens.accessToken)).toMatchObject({
      sub: userId,
      sid: sessionId,
      user: {
        ...user,
        onboardingCompletedAt: user.onboardingCompletedAt.toISOString(),
        createdAt: user.createdAt.toISOString(),
      },
    });
  });

  describe('when another request has already rotated the token', () => {
    const user = { id: 'user-id', email: 'student@dimigo.hs.kr' };
    const session = {
      id: 'session-id',
      userId: user.id,
      expiresAt: new Date(Date.now() + 60_000),
    };

    function refreshWith(rotated: unknown[], previous: unknown[]) {
      const where = vi.fn();
      const limit = vi
        .fn()
        .mockResolvedValueOnce(previous)
        .mockResolvedValueOnce([user]);
      where.mockReturnValue({ limit });
      const db = {
        update: () => ({
          set: () => ({
            where: () => ({ returning: () => Promise.resolve(rotated) }),
          }),
        }),
        select: () => ({ from: () => ({ where }) }),
      };
      const service = new AuthService(
        { db } as unknown as DatabaseService,
        {
          get: () => undefined,
          getOrThrow: () => 'a'.repeat(32),
        } as unknown as ConfigService,
        {} as EmailCodeService,
      );
      return { result: service.refresh('shared-token'), where };
    }

    it('gives it the same new token within the grace period', async () => {
      const { result, where } = refreshWith([], [session]);
      const late = await result;
      const lateAgain = await refreshWith([], [session]).result;
      expect(late.refreshToken).toBe(lateAgain.refreshToken);
      expect(late.refreshToken).not.toBe('shared-token');
      expect(decodeJwt(late.accessToken)).toMatchObject({ sid: session.id });

      const { sql, params } = new PgDialect().sqlToQuery(
        where.mock.calls[0][0],
      );
      expect(sql).toContain('"previous_token_hash" = $1');
      expect(sql).toContain('"rotated_at" > $3');
      const age = Date.now() - new Date(params[2] as string).getTime();
      expect(age).toBeGreaterThanOrEqual(60_000);
      expect(age).toBeLessThan(65_000);
    });

    it('rejects it when the grace period does not apply', async () => {
      await expect(refreshWith([], []).result).rejects.toThrow('Unauthorized');
    });
  });
});

describe('AuthService email code requests', () => {
  function withUsers(found: Array<{ id: string }>, send: () => Promise<void>) {
    const limit = vi.fn().mockResolvedValue(found);
    const db = {
      select: () => ({ from: () => ({ where: () => ({ limit }) }) }),
    };
    return new AuthService(
      { db } as unknown as DatabaseService,
      {} as ConfigService,
      { send } as unknown as EmailCodeService,
    );
  }

  it('returns before the code is sent', async () => {
    // Never settles, so waiting for it would never return.
    const send = vi.fn(() => new Promise<void>(() => {}));
    const service = withUsers([{ id: 'student-id' }], send);
    expect(
      service.requestEmailCode('Student@dimigo.hs.kr', 'login'),
    ).toBeUndefined();
    await vi.waitFor(() =>
      expect(send).toHaveBeenCalledWith('student@dimigo.hs.kr', 'login'),
    );
  });

  it('sends a login code to an address without an account', async () => {
    const send = vi.fn(() => Promise.resolve());
    withUsers([], send).requestEmailCode('student@dimigo.hs.kr', 'login');
    await vi.waitFor(() =>
      expect(send).toHaveBeenCalledWith('student@dimigo.hs.kr', 'login'),
    );
  });

  it('sends no sign-up code to an address with an account', async () => {
    const send = vi.fn(() => Promise.resolve());
    await withUsers([{ id: 'student-id' }], send)['sendEmailCode'](
      'student@dimigo.hs.kr',
      'signup',
    );
    expect(send).not.toHaveBeenCalled();
  });

  it('logs a failure to send instead of reporting it', async () => {
    const error = new Error('Gmail is down');
    const service = withUsers([{ id: 'student-id' }], () =>
      Promise.reject(error),
    );
    const log = vi
      .spyOn(service['logger'], 'error')
      .mockImplementation(() => undefined);
    service.requestEmailCode('student@dimigo.hs.kr', 'login');
    await vi.waitFor(() =>
      expect(log).toHaveBeenCalledWith('Failed to send a login code', error),
    );
  });
});

describe('AuthService email code sign-in', () => {
  function withAccounts(created: unknown[], found: unknown[]) {
    const db = {
      insert: () => ({
        values: () => ({
          onConflictDoNothing: () => ({
            returning: () => Promise.resolve(created),
          }),
        }),
      }),
      select: () => ({
        from: () => ({
          where: () => ({ limit: () => Promise.resolve(found) }),
        }),
      }),
    };
    const service = new AuthService(
      { db } as unknown as DatabaseService,
      {} as ConfigService,
      { consume: () => Promise.resolve() } as unknown as EmailCodeService,
    );
    const issueTokens = vi.fn().mockResolvedValue({});
    Object.assign(service, { issueTokens });
    return { service, issueTokens };
  }
  const email = 'student@dimigo.hs.kr';

  it('creates an account when logging in without one', async () => {
    const { service, issueTokens } = withAccounts([{ id: 'new-id' }], []);
    await service.finishEmailCode(email, 'login', '123456');
    expect(issueTokens).toHaveBeenCalledWith('new-id');
  });

  it('logs in to an existing account', async () => {
    const { service, issueTokens } = withAccounts([], [{ id: 'student-id' }]);
    await service.finishEmailCode(email, 'login', '123456');
    expect(issueTokens).toHaveBeenCalledWith('student-id');
  });

  it('does not sign up an existing account again', async () => {
    const { service, issueTokens } = withAccounts([], [{ id: 'student-id' }]);
    await expect(
      service.finishEmailCode(email, 'signup', '123456'),
    ).rejects.toThrow('Account already exists');
    expect(issueTokens).not.toHaveBeenCalled();
  });
});

describe('AuthService Google start', () => {
  async function start(next?: string) {
    const values = vi.fn().mockResolvedValue(undefined);
    const service = new AuthService(
      { db: { insert: () => ({ values }) } } as unknown as DatabaseService,
      {} as ConfigService,
      {} as EmailCodeService,
    );
    service['googleConfig'] = new oidc.Configuration(
      {
        issuer: 'https://accounts.google.com',
        authorization_endpoint: 'https://accounts.google.com/auth',
      },
      'client-id',
    );
    const redirectUri = 'https://app.example.com/google/login/callback';
    const { url, state } = await service.startGoogle(
      'login',
      redirectUri,
      next,
    );
    const { searchParams } = new URL(url);
    expect(searchParams.get('redirect_uri')).toBe(redirectUri);
    expect(searchParams.get('state')).toBe(state);
    expect(values.mock.calls[0][0].stateHash).toBe(
      createHash('sha256').update(state).digest('hex'),
    );
    return state.split('.');
  }

  it('carries the path to return to in the state', async () => {
    const [random, next] = await start('/surveys/1?q=설문');
    expect(random.length).toBeGreaterThanOrEqual(43);
    expect(Buffer.from(next, 'base64url').toString()).toBe('/surveys/1?q=설문');
  });

  it('uses only a random state without a path', async () => {
    expect(await start()).toHaveLength(1);
  });
});
