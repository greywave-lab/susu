import { Injectable, UnauthorizedException } from '@nestjs/common';
import { StrKey, type Transaction, WebAuth } from '@stellar/stellar-sdk';
import { AuthChallengeRepository } from '../repositories/auth-challenge.repository.js';
import { AuthSettings } from './auth.settings.js';

export interface Challenge {
  /** The challenge transaction, base64 XDR, for the wallet to sign. */
  transaction: string;
  /** The network the wallet must sign for. */
  networkPassphrase: string;
  expiresAt: Date;
}

/**
 * SEP-10 style sign-in challenges. The wallet proves it controls an address
 * by signing a transaction that can never be submitted (sequence 0, from the
 * server's account) and carries a random, single-use nonce.
 *
 * Signing a transaction works in every wallet Stellar Wallets Kit supports
 * (Varial, LOBSTR, WalletConnect), unlike signing an arbitrary message.
 */
@Injectable()
export class ChallengeService {
  constructor(
    private readonly settings: AuthSettings,
    private readonly challenges: AuthChallengeRepository,
  ) {}

  /** Builds and records a challenge for `walletAddress` (G...). */
  async create(walletAddress: string): Promise<Challenge> {
    const s = this.settings;
    const transaction = WebAuth.buildChallengeTx(
      s.serverKeypair,
      walletAddress,
      s.homeDomain,
      s.challengeTtlSeconds,
      s.networkPassphrase,
      s.webAuthDomain,
    );
    const { tx } = this.read(transaction);
    const expiresAt = new Date(Number(tx.timeBounds?.maxTime ?? 0) * 1000);
    // Keeps the table small: expired challenges can never be used again.
    await this.challenges.deleteExpired(new Date());
    await this.challenges.create({ nonce: nonceOf(tx), walletAddress, expiresAt });
    return { transaction, networkPassphrase: s.networkPassphrase, expiresAt };
  }

  /**
   * Checks a challenge the wallet signed and returns the wallet address.
   * Rejects it unless it was issued by this server for this network and
   * domain, is unexpired, is signed by the wallet, and hasn't been used.
   */
  async verify(signedTransaction: string): Promise<string> {
    const s = this.settings;
    const { tx, clientAccountID } = this.read(signedTransaction);

    if (!StrKey.isValidEd25519PublicKey(clientAccountID)) {
      throw new UnauthorizedException('Sign-in needs a regular account address (G...)');
    }

    try {
      WebAuth.verifyChallengeTxSigners(
        signedTransaction,
        s.serverKeypair.publicKey(),
        s.networkPassphrase,
        [clientAccountID],
        s.homeDomain,
        s.webAuthDomain,
      );
    } catch (error) {
      throw invalid(error);
    }

    const fresh = await this.challenges.consume(nonceOf(tx), clientAccountID, new Date());
    if (!fresh) {
      throw new UnauthorizedException('This challenge has already been used or has expired');
    }
    return clientAccountID;
  }

  private read(transaction: string) {
    const s = this.settings;
    try {
      return WebAuth.readChallengeTx(
        transaction,
        s.serverKeypair.publicKey(),
        s.networkPassphrase,
        s.homeDomain,
        s.webAuthDomain,
      );
    } catch (error) {
      throw invalid(error);
    }
  }
}

/** The random nonce in the challenge's first (manageData) operation. */
function nonceOf(tx: Transaction): string {
  const [operation] = tx.operations;
  if (operation?.type !== 'manageData' || !operation.value) {
    throw new UnauthorizedException('Invalid challenge: missing nonce');
  }
  const value: unknown = operation.value;
  return Buffer.isBuffer(value) ? value.toString('utf8') : String(value);
}

function invalid(error: unknown): UnauthorizedException {
  const reason = error instanceof Error ? error.message : 'unreadable transaction';
  return new UnauthorizedException(`Invalid challenge: ${reason}`);
}
