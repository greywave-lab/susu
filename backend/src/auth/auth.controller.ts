import { Body, Controller, Get, HttpCode, Post, Res } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import { accountAddressSchema } from '../common/validation/stellar.schemas.js';
import { SESSION_AUTH } from '../docs/api-docs.js';
import {
  challengeSchema,
  errorSchema,
  sessionSchema,
  signedInSchema,
} from '../docs/api-schemas.js';
import { RATE_LIMITS, SESSION_COOKIE } from './auth.constants.js';
import { AuthService } from './auth.service.js';
import { AuthSettings } from './auth.settings.js';
import { Authenticated, CurrentUser } from './decorators.js';
import { clearedSessionCookieOptions, sessionCookieOptions } from './session-cookie.js';
import type { SessionUser } from './session-user.js';

const challengeBody = z.object({ address: accountAddressSchema });
const verifyBody = z.object({
  /** The challenge transaction after the wallet signed it, base64 XDR. */
  transaction: z.string().min(1).max(10_000),
});

/**
 * Wallet sign-in:
 * 1. POST /auth/challenge with the wallet address → a transaction to sign.
 * 2. The wallet signs it (signTransaction).
 * 3. POST /auth/verify with the signed transaction → session cookie.
 */
@ApiTags('Auth')
@ApiTooManyRequestsResponse({ description: 'Rate limit exceeded' })
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly settings: AuthSettings,
  ) {}

  @Post('challenge')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Start sign-in: get a challenge transaction for the wallet to sign',
    description:
      'Sign the returned transaction with the wallet (e.g. signTransaction), then send it to POST /auth/verify before expiresAt.',
  })
  @ApiOkResponse({ standardSchema: challengeSchema })
  @ApiBadRequestResponse({ description: 'Not an account address', standardSchema: errorSchema })
  @Throttle({ default: RATE_LIMITS.challenge })
  challenge(@Body({ schema: challengeBody }) body: z.infer<typeof challengeBody>) {
    return this.auth.challenge(body.address);
  }

  @Post('verify')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Finish sign-in: send the signed challenge, get the session cookie',
    description:
      'On success sets the httpOnly susu_session cookie. Each challenge can be used once.',
  })
  @ApiOkResponse({
    standardSchema: signedInSchema,
    description: 'Signed in; Set-Cookie: susu_session',
  })
  @ApiUnauthorizedResponse({
    description: 'Invalid, expired, reused or wrongly signed challenge',
    standardSchema: errorSchema,
  })
  @Throttle({ default: RATE_LIMITS.verify })
  async verify(
    @Body({ schema: verifyBody }) body: z.infer<typeof verifyBody>,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { session, user } = await this.auth.signIn(body.transaction);
    response.cookie(SESSION_COOKIE, session.token, sessionCookieOptions(this.settings));
    return { walletAddress: user.walletAddress, profile: user, expiresAt: session.expiresAt };
  }

  @Post('logout')
  @HttpCode(204)
  @ApiOperation({ summary: 'Sign out: clear the session cookie' })
  @ApiNoContentResponse({ description: 'Cookie cleared' })
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie(SESSION_COOKIE, clearedSessionCookieOptions(this.settings));
  }

  @Get('me')
  @Authenticated()
  @ApiCookieAuth(SESSION_AUTH)
  @ApiOperation({ summary: 'The signed-in wallet and its profile' })
  @ApiOkResponse({ standardSchema: sessionSchema })
  @ApiUnauthorizedResponse({ description: 'Not signed in', standardSchema: errorSchema })
  me(@CurrentUser() user: SessionUser) {
    return this.auth.me(user.walletAddress);
  }
}
