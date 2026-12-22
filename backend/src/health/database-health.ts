/**
 * Whether the database answers. The health check depends on this, not on
 * Prisma, so it can be tested without a database. Bound to the Prisma
 * implementation in PersistenceModule.
 */
export abstract class DatabaseHealth {
  /** Resolves when the database answers a trivial query; rejects otherwise. */
  abstract ping(): Promise<void>;
}
