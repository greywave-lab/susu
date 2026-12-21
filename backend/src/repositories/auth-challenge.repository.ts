import type { AuthChallenge } from '../domain/auth-challenge.js';

/**
 * Storage for sign-in challenge nonces, so each signed challenge is accepted
 * at most once. Backed by the database (not memory) so this holds across
 * restarts and multiple app instances.
 */
export abstract class AuthChallengeRepository {
  abstract create(challenge: AuthChallenge): Promise<void>;

  /**
   * Marks the challenge used, atomically, if it exists, belongs to
   * `walletAddress`, hasn't been used, and hasn't expired at `now`.
   * Returns false otherwise, including when another request used it first.
   */
  abstract consume(nonce: string, walletAddress: string, now: Date): Promise<boolean>;

  /** Deletes challenges that expired before `now`. Returns how many. */
  abstract deleteExpired(now: Date): Promise<number>;
}
