import { currentCycle } from '@/lib/circles/rules';
import type { Circle, GroupDetail, Member } from '@/lib/domain/types';
import {
  formatAmount,
  formatCadence,
  formatDateTime,
  formatTimeUntil,
  multiplyAmount,
} from '@/lib/format';
import { shortAddress } from '@/lib/stellar/address';
import { tokenInfo } from '@/lib/stellar/tokens';

/**
 * Display values derived from a circle's on-chain fields. Circles have no
 * name on-chain, so they're labelled by their terms and contract address.
 */

export type CircleColor = 'indigo' | 'terra' | 'gold';

const COLORS: CircleColor[] = ['indigo', 'terra', 'gold'];

/** A stable colour from the address, so a circle keeps its colour everywhere. */
export function circleColor(address: string): CircleColor {
  let hash = 0;
  for (const char of address) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
}

export function tokenSymbol(circle: Pick<Circle, 'tokenAddress'>): string {
  return tokenInfo(circle.tokenAddress).symbol;
}

/** e.g. "50 XLM". */
export function contributionLabel(circle: Circle): string {
  return formatAmount(circle.contributionAmount, tokenSymbol(circle));
}

/** e.g. "50 XLM · Weekly": the circle's title. */
export function circleTitle(circle: Circle): string {
  return `${contributionLabel(circle)} · ${formatCadence(circle.cycleDuration)}`;
}

/** e.g. "Circle CALL…XRAT". */
export function circleSubtitle(circle: Circle): string {
  return `Circle ${shortAddress(circle.address)}`;
}

/**
 * Each cycle's pot when everyone pays: one contribution per member. Before the
 * start, it's the pot if the circle fills up.
 */
export function potLabel(circle: Circle): string {
  const members = circle.status === 'forming' ? circle.maxMembers : circle.memberCount;
  return formatAmount(multiplyAmount(circle.contributionAmount, members), tokenSymbol(circle));
}

/** The circle's stage in plain words, mirroring the contract's `GroupStatus`. */
export function statusLabel(circle: Circle): 'Forming' | 'Active' | 'Completed' {
  switch (circle.status) {
    case 'forming':
      return 'Forming';
    case 'active':
      return 'Active';
    case 'completed':
      return 'Completed';
  }
}

/** One line on where the circle is within its stage. */
export function statusDetail(circle: Circle): string {
  switch (circle.status) {
    case 'forming':
      return circle.memberCount >= circle.maxMembers
        ? 'Full'
        : `${circle.memberCount} of ${circle.maxMembers} joined`;
    case 'active':
      return `Cycle ${circle.currentCycle} of ${circle.memberCount}`;
    case 'completed':
      return 'Every member paid out';
  }
}

/** A countdown and the exact time: "2 days, 4 hrs left · Jan 12, 2027, 10:00 AM UTC". */
export function countdownLabel(iso: string, now: Date = new Date(), timeZone?: string): string {
  const left = formatTimeUntil(new Date(iso), now);
  return `${left === 'Now' ? 'Passed' : `${left} left`} · ${formatDateTime(iso, timeZone)}`;
}

/** Members in rotation (sign-up) order. */
export function rotation(circle: GroupDetail): Member[] {
  return [...circle.members].sort((a, b) => a.position - b.position);
}

/** Who receives the current cycle's pot, or who is first in line before the start. */
export function nextRecipient(circle: GroupDetail): string | undefined {
  const cycle = currentCycle(circle);
  if (cycle) return cycle.recipientAddress;
  if (circle.status === 'forming') return rotation(circle)[0]?.walletAddress;
  return undefined;
}
