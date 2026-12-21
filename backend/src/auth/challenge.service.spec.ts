import { UnauthorizedException } from '@nestjs/common';
import { Keypair, Networks, type Transaction, TransactionBuilder } from '@stellar/stellar-sdk';
import { signChallenge, testAuthSettings, testServerKeypair } from '../../test/support/auth.js';
import { InMemoryAuthChallengeRepository } from '../../test/support/in-memory.repositories.js';
import { ChallengeService } from './challenge.service.js';

describe('ChallengeService', () => {
  let challenges: InMemoryAuthChallengeRepository;
  let service: ChallengeService;
  let wallet: Keypair;

  beforeEach(() => {
    challenges = new InMemoryAuthChallengeRepository();
    service = new ChallengeService(testAuthSettings(), challenges);
    wallet = Keypair.random();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('create', () => {
    it('builds a server-signed challenge for the wallet and records its nonce', async () => {
      const challenge = await service.create(wallet.publicKey());

      const tx = TransactionBuilder.fromXDR(challenge.transaction, Networks.TESTNET) as Transaction;
      expect(tx.source).toBe(testServerKeypair.publicKey());
      expect(tx.sequence).toBe('0');
      expect(tx.operations[0]).toMatchObject({
        type: 'manageData',
        name: 'susu.test auth',
        source: wallet.publicKey(),
      });
      expect(tx.signatures).toHaveLength(1);
      expect(challenge.networkPassphrase).toBe(Networks.TESTNET);

      const [stored] = [...challenges.rows.values()];
      expect(stored.walletAddress).toBe(wallet.publicKey());
      expect(stored.expiresAt).toEqual(challenge.expiresAt);
    });

    it('expires after the configured TTL', async () => {
      const before = Date.now();
      const { expiresAt } = await service.create(wallet.publicKey());
      const seconds = (expiresAt.getTime() - before) / 1000;
      expect(seconds).toBeGreaterThan(290);
      expect(seconds).toBeLessThanOrEqual(301);
    });

    it('removes expired challenges', async () => {
      await challenges.create({
        nonce: 'old',
        walletAddress: wallet.publicKey(),
        expiresAt: new Date(Date.now() - 1000),
      });

      await service.create(wallet.publicKey());

      expect(challenges.rows.has('old')).toBe(false);
    });

    it('uses a fresh nonce every time', async () => {
      await service.create(wallet.publicKey());
      await service.create(wallet.publicKey());
      expect(challenges.rows.size).toBe(2);
    });
  });

  describe('verify', () => {
    it('accepts a challenge signed by the wallet and returns its address', async () => {
      const { transaction } = await service.create(wallet.publicKey());

      await expect(service.verify(signChallenge(transaction, wallet))).resolves.toBe(
        wallet.publicKey(),
      );
    });

    it('rejects a challenge the wallet did not sign', async () => {
      const { transaction } = await service.create(wallet.publicKey());

      await expect(service.verify(transaction)).rejects.toThrow(UnauthorizedException);
    });

    it('rejects a challenge signed by a different key', async () => {
      const { transaction } = await service.create(wallet.publicKey());

      await expect(service.verify(signChallenge(transaction, Keypair.random()))).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('accepts each signed challenge only once', async () => {
      const { transaction } = await service.create(wallet.publicKey());
      const signed = signChallenge(transaction, wallet);
      await service.verify(signed);

      await expect(service.verify(signed)).rejects.toThrow(/already been used or has expired/);
    });

    it('rejects an expired challenge', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-12-21T12:00:00Z'));
      const { transaction } = await service.create(wallet.publicKey());
      const signed = signChallenge(transaction, wallet);

      vi.setSystemTime(new Date('2026-12-21T12:10:00Z'));

      await expect(service.verify(signed)).rejects.toThrow(UnauthorizedException);
    });

    it('rejects a challenge built for another network', async () => {
      const mainnet = new ChallengeService(
        testAuthSettings({ STELLAR_NETWORK_PASSPHRASE: Networks.PUBLIC }),
        challenges,
      );
      const { transaction } = await mainnet.create(wallet.publicKey());

      await expect(
        service.verify(signChallenge(transaction, wallet, Networks.PUBLIC)),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rejects a challenge issued by another server', async () => {
      const otherServer = new ChallengeService(
        testAuthSettings({ AUTH_SERVER_SECRET_KEY: Keypair.random().secret() }),
        challenges,
      );
      const { transaction } = await otherServer.create(wallet.publicKey());

      await expect(service.verify(signChallenge(transaction, wallet))).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('rejects a challenge whose nonce this server never issued', async () => {
      const { transaction } = await service.create(wallet.publicKey());
      challenges.rows.clear();

      await expect(service.verify(signChallenge(transaction, wallet))).rejects.toThrow(
        /already been used or has expired/,
      );
    });

    it('rejects input that is not a transaction', async () => {
      await expect(service.verify('not-xdr')).rejects.toThrow(UnauthorizedException);
    });
  });
});
