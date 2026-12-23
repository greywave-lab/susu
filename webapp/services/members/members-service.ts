import type { WalletOverview } from '@/lib/domain/types';

/** Reads a wallet's circles and profile. */
export interface MembersService {
  /** Any wallet's circles, created circles and profile (public). */
  getWallet(address: string): Promise<WalletOverview>;
}
