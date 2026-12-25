import type { ChainEvent } from '../domain/chain-event.js';

/** The append-only log of processed contract events. */
export abstract class ChainEventRepository {
  /** Newest first. */
  abstract listByCircle(circleAddress: string, limit: number): Promise<ChainEvent[]>;

  /**
   * Events of any of these circles, newest first. With `beforeLedger`, only
   * events from earlier ledgers (for paging back through a feed).
   */
  abstract listByCircles(
    circleAddresses: string[],
    limit: number,
    beforeLedger?: number,
  ): Promise<ChainEvent[]>;

  /**
   * Appends an event. Returns false, changing nothing, if the event (same
   * contract, ledger, transaction and index) was already recorded, so the
   * indexer can safely retry.
   */
  abstract record(event: ChainEvent): Promise<boolean>;
}
