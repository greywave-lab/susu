import type { CircleStatus } from '../domain/circle.js';

/**
 * One contract event, decoded to plain JSON. Addresses are strkeys (G.../C...),
 * i128/u64 values are decimal strings, and byte arrays are hex.
 */
export interface ChainEventRecord {
  /** The RPC's event id, unique across the network. */
  id: string;
  contractAddress: string;
  /** The event name: its first topic, e.g. "member_joined". */
  name: string;
  /** The topics after the name. */
  topics: unknown[];
  /** The event data (a map keyed by field name for Susu events). */
  data: unknown;
  ledger: number;
  ledgerClosedAt: Date;
  txHash: string;
  /** Position of the event within its transaction. */
  eventIndex: number;
}

export type EventQuery = { contractIds: string[]; limit: number } & (
  { startLedger: number; cursor?: never } | { cursor: string; startLedger?: never }
);

export interface EventPage {
  events: ChainEventRecord[];
  /** Where to continue from with the next query. */
  cursor: string;
  /** The newest ledger the RPC knew of when it answered. */
  latestLedger: number;
}

/** A circle's state read straight from its group contract. Times are unix seconds. */
export interface GroupSnapshot {
  initiator: string;
  config: {
    token: string;
    contributionAmount: string;
    cycleDuration: number;
    maxMembers: number;
    firstDue: number | null;
    inviteOnly: boolean;
  };
  state: {
    status: CircleStatus;
    currentCycle: number;
    memberCount: number;
    startedAt: number;
  };
  /** In rotation order. */
  members: {
    walletAddress: string;
    position: number;
    stake: string;
    paidOut: boolean;
    missedCount: number;
  }[];
  /** The cycle in progress, or null while forming. */
  currentCycle: {
    number: number;
    recipient: string;
    deadline: number;
    contributions: number;
    settled: boolean;
    payout: string;
  } | null;
}

/**
 * Read access to the chain. The indexer depends on this, not on the RPC
 * client, so it can be tested with a fake.
 */
export abstract class ChainSource {
  /** The oldest and newest ledgers the RPC can serve events for. */
  abstract ledgerWindow(): Promise<{ oldest: number; latest: number }>;
  /** One page of events from these contracts, oldest first. */
  abstract events(query: EventQuery): Promise<EventPage>;
  /** A circle's config, state, members and current cycle. */
  abstract readGroup(address: string): Promise<GroupSnapshot>;
  /** Whether `wallet` is on the circle's invite list. */
  abstract isInvited(circleAddress: string, wallet: string): Promise<boolean>;
}
