import type { ChainEvent } from '@/lib/domain/types';

/** Reads the circles' contract events, newest first. */
export interface ActivityService {
  /** Events in one circle. */
  listCircleActivity(circleAddress: string, limit?: number): Promise<ChainEvent[]>;
  /** Events across several circles (e.g. a wallet's), merged newest first. */
  listActivityFor(circleAddresses: string[], limit?: number): Promise<ChainEvent[]>;
}
