/** Where a circle is in its life, mirroring the group contract's GroupStatus. */
export type CircleStatus = 'forming' | 'active' | 'completed';

/** One savings circle: a susu-group contract deployed by the factory. */
export interface Circle {
  /** The group contract address (C...). */
  address: string;
  factoryAddress: string;
  initiatorAddress: string;
  tokenAddress: string;
  /** Token amount in the smallest unit, as a decimal string (contracts use i128). */
  contributionAmount: string;
  /** Seconds. */
  cycleDuration: number;
  maxMembers: number;
  status: CircleStatus;
  /** The cycle in progress, from 1. Zero while forming. */
  currentCycle: number;
  memberCount: number;
  startedAt: Date | null;
  completedAt: Date | null;
  createdLedger: number;
  createdAt: Date;
  /** When cycle 1's contributions are due, if the initiator set a date. */
  firstDue: Date | null;
  /** Only invited wallets may join. Membership and amounts stay public on-chain. */
  inviteOnly: boolean;
}
