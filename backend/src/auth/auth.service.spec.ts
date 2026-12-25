import { JwtService } from '@nestjs/jwt';
import { Keypair } from '@stellar/stellar-sdk';
import { signChallenge, testAuthSettings } from '../../test/support/auth.js';
import {
  InMemoryAuthChallengeRepository,
  InMemoryUserRepository,
} from '../../test/support/in-memory.repositories.js';
import { FakeStorageGateway } from '../../test/support/fake-storage.gateway.js';
import { ProfileViews } from '../profile/profile-views.js';
import { AuthService } from './auth.service.js';
import { ChallengeService } from './challenge.service.js';
import { SessionService } from './session.service.js';

describe('AuthService', () => {
  let users: InMemoryUserRepository;
  let sessions: SessionService;
  let service: AuthService;

  beforeEach(() => {
    const settings = testAuthSettings();
    users = new InMemoryUserRepository();
    sessions = new SessionService(new JwtService(), settings);
    service = new AuthService(
      new ChallengeService(settings, new InMemoryAuthChallengeRepository()),
      sessions,
      users,
      new ProfileViews(new FakeStorageGateway()),
    );
  });

  it('signs a wallet in: creates its user and issues a session for it', async () => {
    const wallet = Keypair.random();
    const { transaction } = await service.challenge(wallet.publicKey());

    const { session, user } = await service.signIn(signChallenge(transaction, wallet));

    expect(user.walletAddress).toBe(wallet.publicKey());
    expect(await users.findByWallet(wallet.publicKey())).not.toBeNull();
    expect(await sessions.verify(session.token)).toEqual({ walletAddress: wallet.publicKey() });
  });

  it('keeps an existing profile when the wallet signs in again', async () => {
    const wallet = Keypair.random();
    await users.upsert({ walletAddress: wallet.publicKey(), displayName: 'Ada' });
    const { transaction } = await service.challenge(wallet.publicKey());

    const { user } = await service.signIn(signChallenge(transaction, wallet));

    expect(user.displayName).toBe('Ada');
  });

  it("returns the signed-in wallet's profile from me()", async () => {
    const wallet = Keypair.random().publicKey();
    await users.upsert({ walletAddress: wallet, displayName: 'Bayo' });

    expect(await service.me(wallet)).toMatchObject({
      walletAddress: wallet,
      profile: { displayName: 'Bayo' },
    });
  });
});
