/**
 * Domain types the UI works with. Services map backend responses and sample
 * data into these, so screens never depend on a transport format.
 */

export type CircleColor = 'indigo' | 'terra' | 'gold';

/** A savings circle as shown in lists and headers. Labels are display-ready. */
export interface CircleSummary {
  /** Circle identifier: the group contract address once the backend is live. */
  id: string;
  name: string;
  memberCount: number;
  /** e.g. "250 XLM" */
  potLabel: string;
  /** Contribution per cycle, e.g. "50 XLM" */
  amountLabel: string;
  /** Time until the next payout, e.g. "2 days, 4 hrs" */
  nextPayoutLabel: string;
  isYourTurn: boolean;
  color: CircleColor;
}

export interface MemberProfile {
  name: string;
  initials: string;
  /** Avatar colour class, e.g. "avatar-indigo" */
  color: string;
}

export type ActivityKind = 'contribution' | 'payout' | 'cycle_completed' | 'penalty';

/** One on-chain event in a circle, as shown in activity feeds. */
export interface ActivityEntry {
  id: string;
  circleId: string;
  kind: ActivityKind;
  title: string;
  detail: string;
  /** e.g. "Today, 10:42 AM" */
  timeLabel: string;
  /** Shortened transaction hash, e.g. "GDT...4JQ" */
  txHash: string;
  /** Ledger sequence, formatted, e.g. "1,204,882" */
  ledger: string;
}
