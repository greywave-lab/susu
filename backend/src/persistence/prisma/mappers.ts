import type { ChainEvent } from '../../domain/chain-event.js';
import type { Circle, CircleStatus } from '../../domain/circle.js';
import type { CircleInvite } from '../../domain/circle-invite.js';
import type { Contribution } from '../../domain/contribution.js';
import type { Cycle } from '../../domain/cycle.js';
import type { Member } from '../../domain/member.js';
import type { User } from '../../domain/user.js';
import {
  CircleStatus as DbCircleStatus,
  type Prisma,
  type ChainEvent as DbChainEvent,
  type Circle as DbCircle,
  type CircleInvite as DbCircleInvite,
  type Contribution as DbContribution,
  type Cycle as DbCycle,
  type Member as DbMember,
  type User as DbUser,
} from '../../generated/prisma/client.js';

// Converts between Prisma rows and domain objects, so nothing outside
// src/persistence depends on Prisma's generated types.

/** NUMERIC(39,0) to a plain integer string, never exponent notation. */
export const amount = (value: Prisma.Decimal): string => value.toFixed(0);

const toStatus: Record<DbCircleStatus, CircleStatus> = {
  FORMING: 'forming',
  ACTIVE: 'active',
  COMPLETED: 'completed',
};

const fromStatus: Record<CircleStatus, DbCircleStatus> = {
  forming: DbCircleStatus.FORMING,
  active: DbCircleStatus.ACTIVE,
  completed: DbCircleStatus.COMPLETED,
};

export const toCircle = (row: DbCircle): Circle => ({
  address: row.address,
  factoryAddress: row.factoryAddress,
  initiatorAddress: row.initiatorAddress,
  tokenAddress: row.tokenAddress,
  contributionAmount: amount(row.contributionAmount),
  cycleDuration: row.cycleDuration,
  maxMembers: row.maxMembers,
  status: toStatus[row.status],
  currentCycle: row.currentCycle,
  memberCount: row.memberCount,
  startedAt: row.startedAt,
  completedAt: row.completedAt,
  createdLedger: row.createdLedger,
  createdAt: row.createdAt,
  firstDue: row.firstDue,
  inviteOnly: row.inviteOnly,
});

/** Circle fields as Prisma writes them, minus the initiator relation. */
export const circleData = (circle: Circle) => ({
  factoryAddress: circle.factoryAddress,
  tokenAddress: circle.tokenAddress,
  contributionAmount: circle.contributionAmount,
  cycleDuration: circle.cycleDuration,
  maxMembers: circle.maxMembers,
  status: fromStatus[circle.status],
  currentCycle: circle.currentCycle,
  memberCount: circle.memberCount,
  startedAt: circle.startedAt,
  completedAt: circle.completedAt,
  createdLedger: circle.createdLedger,
  createdAt: circle.createdAt,
  firstDue: circle.firstDue,
  inviteOnly: circle.inviteOnly,
});

export const toMember = (row: DbMember): Member => ({
  circleAddress: row.circleAddress,
  walletAddress: row.walletAddress,
  position: row.position,
  stake: amount(row.stake),
  paidOut: row.paidOut,
  missedCount: row.missedCount,
  joinedAt: row.joinedAt,
});

export const toCycle = (row: DbCycle): Cycle => ({
  circleAddress: row.circleAddress,
  number: row.number,
  recipientAddress: row.recipientAddress,
  deadline: row.deadline,
  contributions: row.contributions,
  settled: row.settled,
  payout: amount(row.payout),
  settledAt: row.settledAt,
});

export const toContribution = (row: DbContribution): Contribution => ({
  circleAddress: row.circleAddress,
  cycleNumber: row.cycleNumber,
  walletAddress: row.walletAddress,
  amount: amount(row.amount),
  txHash: row.txHash,
  ledger: row.ledger,
  createdAt: row.createdAt,
});

export const toChainEvent = (row: DbChainEvent): ChainEvent => ({
  contractAddress: row.contractAddress,
  circleAddress: row.circleAddress,
  name: row.name,
  ledger: row.ledger,
  ledgerClosedAt: row.ledgerClosedAt,
  txHash: row.txHash,
  eventIndex: row.eventIndex,
  topics: row.topics,
  data: row.data,
});

export const toCircleInvite = (row: DbCircleInvite): CircleInvite => ({
  circleAddress: row.circleAddress,
  walletAddress: row.walletAddress,
  invitedAt: row.invitedAt,
  revokedAt: row.revokedAt,
});

export const toUser = (row: DbUser): User => ({
  walletAddress: row.walletAddress,
  displayName: row.displayName,
  avatarPath: row.avatarPath,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

/** Creates the user for a wallet if it doesn't exist yet. */
export const connectUser = (walletAddress: string) => ({
  connectOrCreate: { where: { walletAddress }, create: { walletAddress } },
});
