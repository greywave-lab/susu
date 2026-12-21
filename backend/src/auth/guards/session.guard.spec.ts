import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Keypair } from '@stellar/stellar-sdk';
import { testAuthSettings } from '../../../test/support/auth.js';
import { httpContext } from '../../../test/support/execution-context.js';
import { SESSION_COOKIE } from '../auth.constants.js';
import { SessionService } from '../session.service.js';
import { SessionGuard } from './session.guard.js';

describe('SessionGuard', () => {
  const sessions = new SessionService(new JwtService(), testAuthSettings());
  const guard = new SessionGuard(sessions);

  it('lets a valid session through and sets request.user', async () => {
    const wallet = Keypair.random().publicKey();
    const { token } = await sessions.issue(wallet);
    const request: Record<string, unknown> = { cookies: { [SESSION_COOKIE]: token } };

    await expect(guard.canActivate(httpContext(request))).resolves.toBe(true);
    expect(request.user).toEqual({ walletAddress: wallet });
  });

  it('rejects a request with no session cookie', async () => {
    await expect(guard.canActivate(httpContext({ cookies: {} }))).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects a request with no cookies at all', async () => {
    await expect(guard.canActivate(httpContext({}))).rejects.toThrow(UnauthorizedException);
  });

  it('rejects an invalid token', async () => {
    const request = { cookies: { [SESSION_COOKIE]: 'not-a-jwt' } };
    await expect(guard.canActivate(httpContext(request))).rejects.toThrow(UnauthorizedException);
  });
});
