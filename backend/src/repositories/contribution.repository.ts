import type { Contribution } from '../domain/contribution.js';

/** Storage for contributions. */
export abstract class ContributionRepository {
  abstract listByCycle(circleAddress: string, cycleNumber: number): Promise<Contribution[]>;

  /** Every contribution the wallet made, in any circle. */
  abstract listByWallet(walletAddress: string): Promise<Contribution[]>;

  /** Records a contribution. Recording the same one twice is a no-op. */
  abstract record(contribution: Contribution): Promise<void>;
}
