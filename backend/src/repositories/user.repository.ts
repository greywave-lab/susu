import type { User, UserProfile } from '../domain/user.js';

/** Storage for users, keyed by wallet address. */
export abstract class UserRepository {
  abstract findByWallet(walletAddress: string): Promise<User | null>;

  /** Creates the user if needed, then applies the given profile fields. */
  abstract upsert(profile: UserProfile): Promise<User>;
}
