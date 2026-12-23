import type { Circle } from '../domain/circle.js';

export interface ListCirclesParams {
  limit: number;
  offset: number;
  /** Include invite-only circles. The public list leaves them out. */
  includeInviteOnly?: boolean;
}

/** Storage for circles. Services depend on this, never on Prisma directly. */
export abstract class CircleRepository {
  abstract findByAddress(address: string): Promise<Circle | null>;

  /** Newest first. Leaves out invite-only circles unless asked. */
  abstract list(params: ListCirclesParams): Promise<Circle[]>;
  /** Every circle's contract address, oldest first. The indexer polls these. */
  abstract listAddresses(): Promise<string[]>;
  /** Circles not completed yet, oldest first. The reconciler checks these. */
  abstract listUnfinished(): Promise<Circle[]>;

  /** Circles the wallet created, newest first. */
  abstract listByInitiator(walletAddress: string): Promise<Circle[]>;

  /** Circles with these addresses, in no particular order. */
  abstract listByAddresses(addresses: string[]): Promise<Circle[]>;

  /** Creates or replaces the circle. Creates its initiator's user if needed. */
  abstract upsert(circle: Circle): Promise<void>;
}
