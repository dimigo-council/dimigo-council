import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { validated } from '#/common/validation';
import { parseCookie } from 'cookie';
import type { Request, Response } from 'express';
import {
  emailCodeDtoSchema,
  emailDtoSchema,
  googleCallbackDtoSchema,
  googleStartDtoSchema,
  onboardingDtoSchema,
  type EmailCodeDto,
  type EmailDto,
  type GoogleCallbackDto,
  type GoogleStartDto,
  type OnboardingDto,
} from '../dto/auth.dto.ts';
import { OAUTH_LIFETIME_MS, type AuthPurpose } from '../helpers/auth-flow.ts';
import { AuthService, type IssuedTokens } from '../providers/auth.service.ts';
import {
  AllowPending,
  Public,
  type AuthenticatedRequest,
} from '../session.guard.ts';
import { UserService } from '../providers/user.service.ts';
import type { AuthUser } from '../auth-user.ts';

const OAUTH_STATE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax' as const,
  path: '/auth',
};
const REFRESH_TOKEN_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax' as const,
  path: '/auth/refresh',
};

@Controller('/auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly user: UserService,
  ) {}

  @AllowPending()
  @Get('/ping')
  ping() {
    return 'pong';
  }

  @AllowPending()
  @Get('/profile')
  getProfile(@Req() request: AuthenticatedRequest): Promise<AuthUser> {
    return this.user.getProfile(request.authSession.user.id);
  }

  @Public()
  @Get('/signup/google')
  async signupWithGoogle(
    @Query(validated(googleStartDtoSchema))
    query: GoogleStartDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.startGoogle('signup', query, response);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('/signup/google/callback')
  async signupWithGoogleCallback(
    @Body(validated(googleCallbackDtoSchema))
    body: GoogleCallbackDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.finishGoogle('signup', body, request, response);
  }

  @Public()
  @Get('/login/google')
  async loginWithGoogle(
    @Query(validated(googleStartDtoSchema))
    query: GoogleStartDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.startGoogle('login', query, response);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('/login/google/callback')
  async loginWithGoogleCallback(
    @Body(validated(googleCallbackDtoSchema))
    body: GoogleCallbackDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.finishGoogle('login', body, request, response);
  }

  private async startGoogle(
    purpose: AuthPurpose,
    query: GoogleStartDto,
    response: Response,
  ) {
    const { url, state } = await this.auth.startGoogle(
      purpose,
      query.redirectUri,
    );
    response.cookie('oauth_state', state, {
      ...OAUTH_STATE_COOKIE_OPTIONS,
      maxAge: OAUTH_LIFETIME_MS,
    });
    return { url };
  }

  private async finishGoogle(
    purpose: AuthPurpose,
    body: GoogleCallbackDto,
    request: Request,
    response: Response,
  ) {
    const state = parseCookie(request.headers.cookie ?? '')['oauth_state'];
    response.clearCookie('oauth_state', OAUTH_STATE_COOKIE_OPTIONS);
    const tokens = await this.auth.finishGoogle(purpose, body, state);
    return this.sendTokens(response, tokens);
  }

  private async finishEmailCode(
    purpose: AuthPurpose,
    body: EmailCodeDto,
    response: Response,
  ) {
    const tokens = await this.auth.finishEmailCode(
      body.email,
      purpose,
      body.code,
    );
    return this.sendTokens(response, tokens);
  }

  /** Sets the refresh token cookie and returns the access token as the body. */
  private sendTokens(response: Response, tokens: IssuedTokens) {
    response.cookie('refresh_token', tokens.refreshToken, {
      ...REFRESH_TOKEN_COOKIE_OPTIONS,
      maxAge: tokens.refreshMaxAge,
    });
    return {
      accessToken: tokens.accessToken,
      tokenType: 'Bearer',
      expiresIn: tokens.expiresIn,
    };
  }

  @Public()
  @HttpCode(HttpStatus.ACCEPTED)
  @Post('/signup/email')
  async requestSignupCode(
    @Body(validated(emailDtoSchema))
    body: EmailDto,
  ): Promise<void> {
    await this.auth.requestEmailCode(body.email, 'signup');
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('/signup/email/callback')
  async signupWithEmailCode(
    @Body(validated(emailCodeDtoSchema))
    body: EmailCodeDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.finishEmailCode('signup', body, response);
  }

  @Public()
  @HttpCode(HttpStatus.ACCEPTED)
  @Post('/login/email')
  async requestLoginCode(
    @Body(validated(emailDtoSchema))
    body: EmailDto,
  ): Promise<void> {
    await this.auth.requestEmailCode(body.email, 'login');
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('/login/email/callback')
  async loginWithEmailCode(
    @Body(validated(emailCodeDtoSchema))
    body: EmailCodeDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.finishEmailCode('login', body, response);
  }

  @AllowPending()
  @Get('/signup/onboarding')
  onboarding(@Req() request: AuthenticatedRequest) {
    return request.authSession.user;
  }

  @AllowPending()
  @HttpCode(HttpStatus.OK)
  @Post('/signup/onboarding')
  async completeOnboarding(
    @Req() request: AuthenticatedRequest,
    @Body(validated(onboardingDtoSchema))
    body: OnboardingDto,
  ) {
    return this.auth.completeOnboarding(
      request.authSession.user.id,
      request.authSession.sessionId,
      body,
    );
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('/refresh')
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken = parseCookie(request.headers.cookie ?? '')[
      'refresh_token'
    ];
    if (!refreshToken) throw new UnauthorizedException();
    const tokens = await this.auth.refresh(refreshToken);
    return this.sendTokens(response, tokens);
  }

  @AllowPending()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('/logout')
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.logout(request.authSession.sessionId);
    response.clearCookie('refresh_token', REFRESH_TOKEN_COOKIE_OPTIONS);
    response.clearCookie('refresh_token', {
      ...REFRESH_TOKEN_COOKIE_OPTIONS,
      path: '/auth',
    });
  }
}
