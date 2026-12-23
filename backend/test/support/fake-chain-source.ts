import {
  ChainSource,
  type ChainEventRecord,
  type EventPage,
  type EventQuery,
  type GroupSnapshot,
} from '../../src/indexer/chain-source.js';
import { IndexerSettings } from '../../src/indexer/indexer.settings.js';

/**
 * An in-memory chain for indexer tests. Events are appended with `emit` and
 * served like getEvents: filtered by contract, oldest first, paged with an
 * opaque cursor (here, the sequence number of the last event served).
 */
export class FakeChainSource extends ChainSource {
  private readonly log: (ChainEventRecord & { seq: number })[] = [];
  latest = 1_000;
  oldest = 1;
  readonly queries: EventQuery[] = [];
  readonly snapshots = new Map<string, GroupSnapshot>();
  readonly invited = new Set<string>();
  rejectCursors = false;

  /** Appends an event at `ledger` (defaults to the latest ledger). */
  emit(
    contractAddress: string,
    name: string,
    topics: unknown[] = [],
    data: unknown = {},
    ledger = this.latest,
  ): ChainEventRecord {
    const seq = this.log.length + 1;
    const event = {
      seq,
      id: `${String(ledger).padStart(12, '0')}-${seq}`,
      contractAddress,
      name,
      topics,
      data,
      ledger,
      ledgerClosedAt: new Date(Date.UTC(2026, 11, 20) + ledger * 5000),
      txHash: `tx${seq}`,
      eventIndex: seq,
    };
    this.log.push(event);
    if (ledger > this.latest) this.latest = ledger;
    return event;
  }

  ledgerWindow() {
    return Promise.resolve({ oldest: this.oldest, latest: this.latest });
  }

  events(query: EventQuery): Promise<EventPage> {
    this.queries.push(query);
    if (query.cursor !== undefined && this.rejectCursors) {
      return Promise.reject(new Error('cursor out of range'));
    }
    const after = query.cursor !== undefined ? Number(query.cursor) : 0;
    const matching = this.log.filter(
      (e) =>
        query.contractIds.includes(e.contractAddress) &&
        e.seq > after &&
        (query.startLedger === undefined || e.ledger >= query.startLedger) &&
        e.ledger <= this.latest,
    );
    const page = matching.slice(0, query.limit);
    const cursor = page.length > 0 ? page[page.length - 1].seq : this.log.length;
    return Promise.resolve({
      events: page.map(({ seq: _seq, ...event }) => event),
      cursor: String(cursor),
      latestLedger: this.latest,
    });
  }

  readGroup(address: string) {
    const snapshot = this.snapshots.get(address);
    return snapshot
      ? Promise.resolve(structuredClone(snapshot))
      : Promise.reject(new Error(`no contract ${address}`));
  }

  isInvited(circleAddress: string, wallet: string) {
    return Promise.resolve(this.invited.has(`${circleAddress}:${wallet}`));
  }
}

/** Indexer settings for tests, without ConfigService. */
export function testIndexerSettings(overrides: Partial<IndexerSettings> = {}): IndexerSettings {
  return {
    enabled: true,
    rpcUrl: 'http://rpc.test',
    networkPassphrase: 'Test SDF Network ; September 2015',
    factoryContractId: undefined,
    startLedger: 1,
    pollIntervalMs: 10_000,
    batchSize: 50,
    reconcileIntervalMs: 300_000,
    ...overrides,
  } as IndexerSettings;
}
