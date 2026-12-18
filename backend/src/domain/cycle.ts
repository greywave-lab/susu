/** One cycle of a circle's rotation. */
export interface Cycle {
  circleAddress: string;
  /** From 1. */
  number: number;
  recipientAddress: string;
  deadline: Date;
  /** How many members have paid. */
  contributions: number;
  settled: boolean;
  /** Amount paid to the recipient, as a decimal string. "0" until settled. */
  payout: string;
  settledAt: Date | null;
}
