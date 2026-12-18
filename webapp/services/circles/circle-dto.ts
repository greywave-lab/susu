import { formatAmount, formatTimeUntil } from '@/lib/format';
import type { CircleColor, CircleSummary } from '@/lib/domain/types';

/**
 * A circle as the backend returns it. Provisional: the final shape is set in
 * feat/backend-groups-api, and only this file and its mapper change then.
 */
export interface CircleDto {
  /** Group contract address. */
  address: string;
  name: string | null;
  memberCount: number;
  /** Contribution per cycle, in the token's smallest unit. */
  contributionAmount: string;
  tokenSymbol: string;
  /** ISO timestamp of the current cycle's deadline, if the circle is active. */
  nextPayoutAt: string | null;
  /** Whether the signed-in member receives the current cycle's pot. */
  isYourTurn: boolean;
}

const COLORS: CircleColor[] = ['indigo', 'terra', 'gold'];

/** Picks a stable colour from the address, so a circle keeps its colour. */
function colorFor(address: string): CircleColor {
  let hash = 0;
  for (const char of address) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
}

export function toCircleSummary(dto: CircleDto, now: Date = new Date()): CircleSummary {
  const pot = (BigInt(dto.contributionAmount) * BigInt(dto.memberCount)).toString();
  return {
    id: dto.address,
    name: dto.name ?? `Circle ${dto.address.slice(0, 4)}…${dto.address.slice(-4)}`,
    memberCount: dto.memberCount,
    potLabel: formatAmount(pot, dto.tokenSymbol),
    amountLabel: formatAmount(dto.contributionAmount, dto.tokenSymbol),
    nextPayoutLabel: dto.nextPayoutAt
      ? formatTimeUntil(new Date(dto.nextPayoutAt), now)
      : 'Not started',
    isYourTurn: dto.isYourTurn,
    color: colorFor(dto.address),
  };
}
