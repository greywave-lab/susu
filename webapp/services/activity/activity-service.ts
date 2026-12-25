import type { ChainEvent } from '@/lib/domain/types';

export interface WalletActivityOptions {
  /** 1 to 100. Defaults to 50. */
  limit?: number;
  /** Only events before this ledger: the oldest ledger already shown, to load the next page. */
  before?: number;
}

/** Reads the circles' contract events, newest first. */
export interface ActivityService {
  /** Events in one circle. */
  listCircleActivity(circleAddress: string, limit?: number): Promise<ChainEvent[]>;
  /** Events in every circle a wallet is a member of or created. */
  listWalletActivity(walletAddress: string, options?: WalletActivityOptions): Promise<ChainEvent[]>;
}
