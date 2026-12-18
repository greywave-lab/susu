import type { Contribution } from '../domain/contribution.js';

/** Storage for contributions. */
export abstract class ContributionRepository {
  abstract listByCycle(circleAddress: string, cycleNumber: number): Promise<Contribution[]>;

  /** Records a contribution. Recording the same one twice is a no-op. */
  abstract record(contribution: Contribution): Promise<void>;
}
