import { Injectable, Logger } from '@nestjs/common';
import type { ChainEvent } from '../domain/chain-event.js';
import { LiveEventBus } from '../live/live-event-bus.js';
import { ChainEventRepository } from '../repositories/chain-event.repository.js';
import { CircleRepository } from '../repositories/circle.repository.js';
import { IndexerCursorRepository } from '../repositories/indexer-cursor.repository.js';
import { Transactor } from '../repositories/transactor.js';
import { ChainSource, type ChainEventRecord, type EventQuery } from './chain-source.js';
import { EventProjector } from './event-projector.js';
import { IndexerSettings } from './indexer.settings.js';

/** getEvents takes at most 25 contract ids per request (5 filters of 5). */
export const CONTRACTS_PER_QUERY = 25;

/** Without INDEXER_START_LEDGER, a fresh database starts this far back (~1 day). */
export const DEFAULT_LOOKBACK_LEDGERS = 17_280;

export const FACTORY_STREAM = 'factory';
export const GROUPS_STREAM = 'groups';

/**
 * Follows the chain:
 *
 * 1. Factory stream: pages through the factory's events with a persisted
 *    paging cursor. Each `group_created` registers a circle.
 * 2. Group streams: pages through the events of every known circle, 25
 *    contracts per request, from the ledger after the last one finished,
 *    up to the ledger the factory stream reached. Capping there means a
 *    circle's first events (in the ledger it was created) are never read
 *    before the circle is registered.
 *
 * Each event is recorded once (the event log's unique key) and its effects
 * are applied only when it was newly recorded, in the same transaction, so
 * re-reading a page changes nothing. Once committed, each new event is
 * published on the live event bus (the SSE stream).
 */
@Injectable()
export class IndexerService {
  private readonly logger = new Logger(IndexerService.name);
  private running = false;

  constructor(
    private readonly chain: ChainSource,
    private readonly circles: CircleRepository,
    private readonly cursors: IndexerCursorRepository,
    private readonly events: ChainEventRepository,
    private readonly transactor: Transactor,
    private readonly projector: EventProjector,
    private readonly settings: IndexerSettings,
    private readonly live: LiveEventBus,
  ) {}

  /** One polling round. Overlapping calls are skipped. Returns events processed. */
  async tick(): Promise<number> {
    const factory = this.settings.factoryContractId;
    if (!factory || this.running) return 0;
    this.running = true;
    try {
      const fromFactory = await this.pollFactory(factory);
      const fromGroups = await this.pollGroups(fromFactory.reachedLedger);
      return fromFactory.processed + fromGroups;
    } finally {
      this.running = false;
    }
  }

  private async pollFactory(factory: string) {
    const saved = await this.cursors.get(FACTORY_STREAM);
    let position: Pick<EventQuery, 'cursor' | 'startLedger'> = saved?.cursor
      ? { cursor: saved.cursor }
      : { startLedger: await this.startLedger(saved?.lastLedger) };
    let processed = 0;

    for (;;) {
      const page = await this.fetch([factory], position, saved?.lastLedger);
      for (const event of page.events) processed += await this.process(event);
      await this.cursors.save({
        stream: FACTORY_STREAM,
        cursor: page.cursor,
        lastLedger: page.latestLedger,
      });
      if (page.events.length < this.settings.batchSize) {
        return { processed, reachedLedger: page.latestLedger };
      }
      position = { cursor: page.cursor };
    }
  }

  private async pollGroups(cap: number) {
    const saved = await this.cursors.get(GROUPS_STREAM);
    const start = saved ? saved.lastLedger + 1 : await this.startLedger();
    if (start > cap) return 0;

    const from = await this.clampToRetention(start);
    const addresses = await this.circles.listAddresses();
    let processed = 0;
    for (let i = 0; i < addresses.length; i += CONTRACTS_PER_QUERY) {
      processed += await this.pollGroupBatch(
        addresses.slice(i, i + CONTRACTS_PER_QUERY),
        from,
        cap,
      );
    }
    await this.cursors.save({ stream: GROUPS_STREAM, cursor: null, lastLedger: cap });
    return processed;
  }

  private async pollGroupBatch(contractIds: string[], startLedger: number, cap: number) {
    let position: Pick<EventQuery, 'cursor' | 'startLedger'> = { startLedger };
    let processed = 0;
    for (;;) {
      const page = await this.fetch(contractIds, position);
      for (const event of page.events) {
        // Later ledgers are read again next round, once the factory has
        // caught up to them.
        if (event.ledger > cap) return processed;
        processed += await this.process(event);
      }
      if (page.events.length < this.settings.batchSize) return processed;
      position = { cursor: page.cursor };
    }
  }

  /**
   * Records the event and applies it if new, then (after the commit)
   * publishes it. Returns 1 if it was new.
   */
  private async process(event: ChainEventRecord): Promise<number> {
    const stored: ChainEvent = {
      contractAddress: event.contractAddress,
      circleAddress: EventProjector.circleAddressOf(event),
      name: event.name,
      ledger: event.ledger,
      ledgerClosedAt: event.ledgerClosedAt,
      txHash: event.txHash,
      eventIndex: event.eventIndex,
      topics: event.topics,
      data: event.data,
    };
    const isNew = await this.transactor.run(async () => {
      if (event.name === 'group_created') await this.projector.registerCircle(event);
      if (!(await this.events.record(stored))) return false;
      await this.projector.apply(event);
      return true;
    });
    if (!isNew) return 0;
    this.live.publish({ type: 'chain_event', event: stored });
    return 1;
  }

  /**
   * Fetches a page. If a saved cursor is no longer served (the RPC only keeps
   * recent events, e.g. after the service slept for days), restarts from the
   * oldest ledger it has; the reconciler repairs anything missed.
   */
  private async fetch(
    contractIds: string[],
    position: Pick<EventQuery, 'cursor' | 'startLedger'>,
    lastLedger?: number,
  ) {
    const limit = this.settings.batchSize;
    try {
      return await this.chain.events({ contractIds, limit, ...position } as EventQuery);
    } catch (error) {
      if (position.cursor === undefined) throw error;
      this.logger.warn(`Cursor rejected (${String(error)}); restarting from the retention window`);
      const startLedger = await this.startLedger(lastLedger);
      return this.chain.events({ contractIds, limit, startLedger });
    }
  }

  /** Where to start reading when there is no usable cursor. */
  private async startLedger(lastLedger?: number) {
    if (lastLedger) return this.clampToRetention(lastLedger + 1);
    if (this.settings.startLedger) return this.clampToRetention(this.settings.startLedger);
    const { latest } = await this.chain.ledgerWindow();
    return this.clampToRetention(latest - DEFAULT_LOOKBACK_LEDGERS);
  }

  private async clampToRetention(ledger: number) {
    const { oldest } = await this.chain.ledgerWindow();
    if (ledger < oldest) {
      this.logger.warn(
        `Ledger ${ledger} is older than the RPC keeps (oldest ${oldest}); events in between are ` +
          'skipped and the reconciler repairs state',
      );
      return oldest;
    }
    return ledger;
  }
}
