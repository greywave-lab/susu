/** Where the indexer has read up to in one event stream (e.g. "factory"). */
export interface IndexerCursor {
  stream: string;
  /** Soroban RPC paging cursor to resume from. */
  cursor: string | null;
  lastLedger: number;
}
