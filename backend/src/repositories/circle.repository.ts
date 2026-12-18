import type { Circle } from '../domain/circle.js';

export interface ListCirclesParams {
  limit: number;
  offset: number;
}

/** Storage for circles. Services depend on this, never on Prisma directly. */
export abstract class CircleRepository {
  abstract findByAddress(address: string): Promise<Circle | null>;

  /** Newest first. */
  abstract list(params: ListCirclesParams): Promise<Circle[]>;

  /** Circles the wallet created, newest first. */
  abstract listByInitiator(walletAddress: string): Promise<Circle[]>;

  /** Circles with these addresses, in no particular order. */
  abstract listByAddresses(addresses: string[]): Promise<Circle[]>;

  /** Creates or replaces the circle. Creates its initiator's user if needed. */
  abstract upsert(circle: Circle): Promise<void>;
}
