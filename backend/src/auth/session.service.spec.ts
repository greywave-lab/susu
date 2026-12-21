import { JwtService } from '@nestjs/jwt';
import { Keypair } from '@stellar/stellar-sdk';
import { testAuthSettings } from '../../test/support/auth.js';
import { SessionService } from './session.service.js';

describe('SessionService', () => {
  const wallet = Keypair.random().publicKey();
  let service: SessionService;

  beforeEach(() => {
    service = new SessionService(new JwtService(), testAuthSettings({ JWT_TTL_SECONDS: '600' }));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('issues a token that verifies back to the wallet', async () => {
    const { token, expiresAt } = await service.issue(wallet);

    expect(await service.verify(token)).toEqual({ walletAddress: wallet });
    expect(expiresAt.getTime() - Date.now()).toBeGreaterThan(590_000);
  });

  it('returns null for a missing token', async () => {
    expect(await service.verify(undefined)).toBeNull();
  });

  it('returns null for a tampered token', async () => {
    const { token } = await service.issue(wallet);
    const tampered = token.slice(0, -2) + (token.endsWith('aa') ? 'bb' : 'aa');

    expect(await service.verify(tampered)).toBeNull();
  });

  it('returns null for a token signed with another secret', async () => {
    const other = new SessionService(
      new JwtService(),
      testAuthSettings({ JWT_SECRET: 'a-completely-different-secret-of-32-chars+' }),
    );
    const { token } = await other.issue(wallet);

    expect(await service.verify(token)).toBeNull();
  });

  it('returns null once the token has expired', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-21T12:00:00Z'));
    const { token } = await service.issue(wallet);

    vi.setSystemTime(new Date('2026-12-21T12:11:00Z'));

    expect(await service.verify(token)).toBeNull();
  });
});
