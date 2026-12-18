/** A member's payment for one cycle. */
export interface Contribution {
  circleAddress: string;
  cycleNumber: number;
  walletAddress: string;
  /** Decimal string. */
  amount: string;
  txHash: string;
  ledger: number;
  createdAt: Date;
}
