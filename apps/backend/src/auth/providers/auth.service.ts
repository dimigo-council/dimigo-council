import { createHash, createHmac, randomBytes } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { SignJWT } from 'jose';
import * as oidc from 'openid-client';
import { DatabaseService } from '#/db/database.service';
import { oauthFlows, sessions, users } from '#/db/schema/index';
import { EmailCodeService } from './email-code.service.ts';
import type { GoogleCallbackDto, OnboardingDto } from '../dto/auth.dto.ts';
import { authUserColumns, type AuthUser } from '../auth-user.ts';
import { accessTokenKey, TOKEN_ISSUER } from '../helpers/access-token.ts';
import { grantedPermissions } from '../helpers/granted-permissions.ts';
import { OAUTH_LIFETIME_MS, type AuthPurpose } from '../helpers/auth-flow.ts';
import {
  SCHOOL_DOMAIN,
  schoolEmail,
  verifiedSchoolGoogleIdentity,
} from '../helpers/school-identity.ts';

const ACCESS_LIFETIME_SECONDS = 15 * 60;
const REFRESH_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
/**
 * How long a rotated refresh token still works. Tabs share one cookie, so two
 * of them can send the same token at once, and a reload can lose the response
 * that carried the new one.
 */
const ROTATION_GRACE_MS = 60 * 1000;

function digest(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  /** Access token lifetime in seconds. */
  expiresIn: number;
  /** Refresh token lifetime in milliseconds. */
  refreshMaxAge: number;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private googleConfig?: oidc.Configuration;

  constructor(
    private readonly database: DatabaseService,
    private readonly config: ConfigService,
    private readonly emailCodes: EmailCodeService,
  ) {}

  private get db(): DatabaseService['db'] {
    return this.database.db;
  }

  private async signAccessToken(userId: string, sessionId: string) {
    const [user] = await this.db
      .select(authUserColumns)
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!user) throw new UnauthorizedException();
    return new SignJWT({
      sid: sessionId,
      user: { ...user, permissions: grantedPermissions(this.config, user) },
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(userId)
      .setIssuer(TOKEN_ISSUER)
      .setAudience(TOKEN_ISSUER)
      .setIssuedAt()
      .setExpirationTime(`${ACCESS_LIFETIME_SECONDS}s`)
      .sign(accessTokenKey(this.config));
  }

  private async issueTokens(userId: string): Promise<IssuedTokens> {
    const refreshToken = randomBytes(32).toString('base64url');
    const [session] = await this.db
      .insert(sessions)
      .values({
        tokenHash: digest(refreshToken),
        userId,
        expiresAt: new Date(Date.now() + REFRESH_LIFETIME_MS),
      })
      .returning({ id: sessions.id });
    return {
      accessToken: await this.signAccessToken(userId, session.id),
      refreshToken,
      expiresIn: ACCESS_LIFETIME_SECONDS,
      refreshMaxAge: REFRESH_LIFETIME_MS,
    };
  }

  /**
   * The token that replaces the given one. It is derived instead of random so
   * that every request made with the same token gets the same successor: the
   * shared cookie is then valid whichever response arrives last.
   */
  private successorOf(refreshToken: string): string {
    return createHmac('sha256', accessTokenKey(this.config))
      .update(`refresh:${refreshToken}`)
      .digest('base64url');
  }

  async refresh(refreshToken: string): Promise<IssuedTokens> {
    const now = new Date();
    const tokenHash = digest(refreshToken);
    const newRefreshToken = this.successorOf(refreshToken);
    const columns = {
      id: sessions.id,
      userId: sessions.userId,
      expiresAt: sessions.expiresAt,
    };
    let [session] = await this.db
      .update(sessions)
      .set({
        tokenHash: digest(newRefreshToken),
        previousTokenHash: tokenHash,
        rotatedAt: now,
      })
      .where(
        and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)),
      )
      .returning(columns);
    // Another request may have just rotated this token. The successor must
    // still be the current token, so the grace period covers one rotation only.
    session ??= (
      await this.db
        .select(columns)
        .from(sessions)
        .where(
          and(
            eq(sessions.previousTokenHash, tokenHash),
            eq(sessions.tokenHash, digest(newRefreshToken)),
            gt(sessions.rotatedAt, new Date(now.getTime() - ROTATION_GRACE_MS)),
            gt(sessions.expiresAt, now),
          ),
        )
        .limit(1)
    )[0];
    if (!session) throw new UnauthorizedException();
    return {
      accessToken: await this.signAccessToken(session.userId, session.id),
      refreshToken: newRefreshToken,
      expiresIn: ACCESS_LIFETIME_SECONDS,
      refreshMaxAge: Math.max(0, session.expiresAt.getTime() - Date.now()),
    };
  }

  async logout(sessionId: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.id, sessionId));
  }

  async completeOnboarding(
    userId: string,
    sessionId: string,
    details: OnboardingDto,
  ): Promise<{
    user: AuthUser;
    accessToken: string;
    tokenType: 'Bearer';
    expiresIn: number;
  }> {
    const [user] = await this.db
      .update(users)
      .set({
        name: details.name,
        grade: details.grade ?? null,
        class: details.class ?? null,
        pictureUrl: details.pictureUrl ?? null,
        gender: details.gender ?? null,
        onboardingCompletedAt: new Date(),
      })
      .where(and(eq(users.id, userId), isNull(users.onboardingCompletedAt)))
      .returning(authUserColumns);
    if (!user) throw new ConflictException('Onboarding is already complete');
    return {
      user: { ...user, permissions: grantedPermissions(this.config, user) },
      accessToken: await this.signAccessToken(userId, sessionId),
      tokenType: 'Bearer',
      expiresIn: ACCESS_LIFETIME_SECONDS,
    };
  }

  private async configuration(): Promise<oidc.Configuration> {
    this.googleConfig ??= await oidc.discovery(
      new URL('https://accounts.google.com'),
      this.config.getOrThrow<string>('GOOGLE_CLIENT_ID'),
      this.config.getOrThrow<string>('GOOGLE_CLIENT_SECRET'),
    );
    return this.googleConfig;
  }

  async startGoogle(
    purpose: AuthPurpose,
    redirectUri: string,
    next?: string,
  ): Promise<{ url: string; state: string }> {
    const config = await this.configuration();
    // Google returns the state unchanged, so it can carry the frontend path. The
    // redirect URI cannot: it must equal a registered one exactly.
    const state =
      oidc.randomState() +
      (next ? `.${Buffer.from(next).toString('base64url')}` : '');
    const nonce = oidc.randomNonce();
    const codeVerifier = oidc.randomPKCECodeVerifier();
    const codeChallenge = await oidc.calculatePKCECodeChallenge(codeVerifier);
    await this.db.insert(oauthFlows).values({
      stateHash: digest(state),
      purpose,
      redirectUri,
      codeVerifier,
      nonce,
      expiresAt: new Date(Date.now() + OAUTH_LIFETIME_MS),
    });
    const url = oidc.buildAuthorizationUrl(config, {
      redirect_uri: redirectUri,
      scope: 'openid email profile',
      response_type: 'code',
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      state,
      nonce,
      hd: SCHOOL_DOMAIN,
      prompt: 'select_account',
    });
    return { url: url.href, state };
  }

  async finishGoogle(
    purpose: AuthPurpose,
    callback: GoogleCallbackDto,
    cookieState: string | undefined,
  ) {
    const { state } = callback;
    if (!cookieState || state !== cookieState)
      throw new UnauthorizedException('Invalid Google sign-in state');
    const [flow] = await this.db
      .delete(oauthFlows)
      .where(
        and(
          eq(oauthFlows.stateHash, digest(state)),
          eq(oauthFlows.purpose, purpose),
          gt(oauthFlows.expiresAt, new Date()),
        ),
      )
      .returning();
    if (!flow) throw new UnauthorizedException('Google sign-in expired');
    const callbackUrl = new URL(flow.redirectUri);
    callbackUrl.searchParams.set('code', callback.code);
    callbackUrl.searchParams.set('state', state);
    if (callback.iss) callbackUrl.searchParams.set('iss', callback.iss);
    const config = await this.configuration();
    const tokens = await oidc.authorizationCodeGrant(config, callbackUrl, {
      pkceCodeVerifier: flow.codeVerifier,
      expectedState: state,
      expectedNonce: flow.nonce,
    });
    const { email, googleSub } = verifiedSchoolGoogleIdentity(tokens.claims());
    const user =
      purpose === 'signup'
        ? await this.createGoogleUser(email, googleSub)
        : await this.findGoogleUser(email, googleSub);
    return this.issueTokens(user.id);
  }

  private async createGoogleUser(email: string, googleSub: string) {
    const [user] = await this.db
      .insert(users)
      .values({ email, googleSub })
      .onConflictDoNothing()
      .returning({ id: users.id });
    if (!user) throw new ConflictException('Account already exists');
    return user;
  }

  private async findGoogleUser(email: string, googleSub: string) {
    const [linkedUser] = await this.db
      .select()
      .from(users)
      .where(eq(users.googleSub, googleSub))
      .limit(1);
    if (linkedUser) return linkedUser;

    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    // Logging in without an account starts sign-up: onboarding comes next.
    if (!user) return this.createGoogleUser(email, googleSub);
    if (user.googleSub)
      throw new UnauthorizedException('Account is not registered');
    const [linked] = await this.db
      .update(users)
      .set({ googleSub })
      .where(and(eq(users.id, user.id), isNull(users.googleSub)))
      .returning({ id: users.id });
    if (!linked) throw new UnauthorizedException('Account is not registered');
    return user;
  }

  /**
   * Starts sending a code and returns without waiting for it. A login code goes
   * to any school address, because logging in without an account starts sign-up.
   * A sign-up code goes only to addresses without an account. Waiting would make
   * the response slower when a code is sent, which tells anyone who asks whether
   * the address has an account. Failures are only logged for the same reason.
   */
  requestEmailCode(emailInput: string, purpose: AuthPurpose): void {
    const email = schoolEmail(emailInput);
    this.sendEmailCode(email, purpose).catch((error: unknown) =>
      this.logger.error(`Failed to send a ${purpose} code`, error),
    );
  }

  private async sendEmailCode(
    email: string,
    purpose: AuthPurpose,
  ): Promise<void> {
    if (purpose === 'signup') {
      const [user] = await this.db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      if (user) return;
    }
    await this.emailCodes.send(email, purpose);
  }

  async finishEmailCode(
    emailInput: string,
    purpose: AuthPurpose,
    code: string,
  ) {
    const email = schoolEmail(emailInput);
    await this.emailCodes.consume(email, purpose, code);
    const [created] = await this.db
      .insert(users)
      .values({ email })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id });
    // A new account, from either flow, still has to complete onboarding.
    if (created) return this.issueTokens(created.id);
    if (purpose === 'signup')
      throw new ConflictException('Account already exists');
    const [user] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (!user) throw new UnauthorizedException('Account is not registered');
    return this.issueTokens(user.id);
  }
}
