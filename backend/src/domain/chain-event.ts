/**
 * One contract event as processed by the indexer. The log is append-only and
 * doubles as each circle's activity feed.
 */
export interface ChainEvent {
  /** The contract that published the event (factory or group). */
  contractAddress: string;
  /** The circle the event is about, when there is one. */
  circleAddress: string | null;
  /** The event name (its first topic), e.g. "member_joined". */
  name: string;
  ledger: number;
  ledgerClosedAt: Date;
  txHash: string;
  /** Position of the event within its transaction. */
  eventIndex: number;
  /** Remaining topics, decoded to JSON. */
  topics: unknown;
  /** Event data, decoded to JSON. */
  data: unknown;
}
