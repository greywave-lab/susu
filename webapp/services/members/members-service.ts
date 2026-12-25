import type { WalletOverview } from '@/lib/domain/types';

/** Reads a wallet's circles, reputation and profile. */
export interface MembersService {
  /** Any wallet's circles, created circles, group contract IDs, reputation and profile (public). */
  getWallet(address: string): Promise<WalletOverview>;
}
