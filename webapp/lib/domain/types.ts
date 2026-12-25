/**
 * Domain types the UI works with. They mirror the backend API (which mirrors
 * the Soroban contracts), so screens read the same fields the chain holds.
 * Token amounts are decimal strings in the token's smallest unit (contracts
 * use i128); timestamps are ISO 8601 strings.
 */

/** Where a circle is in its life, as in the group contract's `GroupStatus`. */
export type CircleStatus = 'forming' | 'active' | 'completed';

/** One savings circle: a susu-group contract deployed by the factory. */
export interface Circle {
  /** The group contract address (C...). */
  address: string;
  factoryAddress: string;
  /** The wallet that created the circle (and joined it first). */
  initiatorAddress: string;
  /** Stellar Asset Contract of the token members save in. */
  tokenAddress: string;
  /** Paid by every member each cycle, and locked once as each member's stake. */
  contributionAmount: string;
  /** Seconds per cycle. */
  cycleDuration: number;
  /** Most members, which is also the most cycles the circle runs. */
  maxMembers: number;
  status: CircleStatus;
  /** The cycle in progress, from 1. 0 while forming. */
  currentCycle: number;
  memberCount: number;
  startedAt: string | null;
  completedAt: string | null;
  /** When cycle 1's contributions are due. Once it passes, anyone may start the circle. */
  firstDue: string | null;
  /** Only wallets the initiator invited may join. Membership is still public on-chain. */
  inviteOnly: boolean;
  createdLedger: number;
  createdAt: string;
}

/** A member's standing in one circle, as in the contract's `MemberState`. */
export interface Member {
  circleAddress: string;
  walletAddress: string;
  /** Place in the payout rotation, from 0: sign-up order. */
  position: number;
  /** Stake still held by the contract. */
  stake: string;
  /** Whether the member has received their pot. */
  paidOut: boolean;
  /** Cycles the member failed to pay for (each covered from their stake). */
  missedCount: number;
  joinedAt: string;
}

/** One cycle of the rotation, as in the contract's `CycleState`. */
export interface Cycle {
  circleAddress: string;
  /** From 1. */
  number: number;
  recipientAddress: string;
  /** After this the cycle can be settled even if some members haven't paid. */
  deadline: string;
  /** How many members have paid. */
  contributions: number;
  settled: boolean;
  /** Paid to the recipient. "0" until settled. */
  payout: string;
  settledAt: string | null;
}

/** `GET /groups/:address`: a circle with its members (rotation order) and cycles. */
export interface GroupDetail extends Circle {
  members: Member[];
  cycles: Cycle[];
}

/** One contract event, as stored by the backend indexer. */
export interface ChainEvent {
  contractAddress: string;
  circleAddress: string | null;
  /** The event name, e.g. "member_joined". */
  name: string;
  ledger: number;
  ledgerClosedAt: string;
  txHash: string;
  eventIndex: number;
  /** Remaining topics after the name, decoded to JSON. */
  topics: unknown;
  /** Event data, decoded to JSON (a map keyed by field name). */
  data: unknown;
}

/** Off-chain profile of a wallet. */
export interface UserProfile {
  walletAddress: string;
  displayName: string | null;
  avatarPath: string | null;
  /** Public URL of the avatar image, or null when there is none. */
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

/** A circle together with one wallet's standing in it. */
export interface CircleMembership extends Circle {
  membership: Member;
}

/** A wallet's track record, counted by the backend from the mirrored contract state. */
export interface Reputation {
  /** Circles the wallet is a member of. */
  circlesJoined: number;
  /** Of those, circles that ran to completion. */
  circlesCompleted: number;
  /** Settled cycles the wallet paid into. */
  cyclesCompleted: number;
  /** Contributions the wallet has made, across every circle. */
  contributionsMade: number;
  /** Cycles the wallet failed to pay for (each covered from its stake). */
  missedPayments: number;
  /** Circles in which the wallet has received its pot. */
  payoutsReceived: number;
}

/** `GET /members/:address` and `GET /me`. */
export interface WalletOverview {
  walletAddress: string;
  profile: UserProfile | null;
  circles: CircleMembership[];
  createdCircles: Circle[];
  /** Every circle (group contract) the wallet is a member of or created, newest first. */
  groupContractIds: string[];
  reputation: Reputation;
}

/** `GET /groups/:address/invites`: a wallet the initiator invited to an invite-only circle. */
export interface Invite {
  walletAddress: string;
  invitedAt: string;
}
