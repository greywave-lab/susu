import type { Cycle } from '../domain/cycle.js';

/** Storage for circle cycles. */
export abstract class CycleRepository {
  /** Oldest first. */
  abstract listByCircle(circleAddress: string): Promise<Cycle[]>;

  /** Creates or replaces the cycle. */
  abstract upsert(cycle: Cycle): Promise<void>;
}
