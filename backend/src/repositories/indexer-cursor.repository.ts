import type { IndexerCursor } from '../domain/indexer-cursor.js';

/** Where the indexer has read up to, per event stream. */
export abstract class IndexerCursorRepository {
  abstract get(stream: string): Promise<IndexerCursor | null>;

  abstract save(cursor: IndexerCursor): Promise<void>;
}
