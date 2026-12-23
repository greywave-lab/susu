/**
 * Runs work in one database transaction. Repository calls made inside `run`
 * (directly or through services) join the transaction, so either all of them
 * are saved or none are. The indexer uses it to record an event and apply its
 * effects atomically.
 */
export abstract class Transactor {
  abstract run<T>(work: () => Promise<T>): Promise<T>;
}
