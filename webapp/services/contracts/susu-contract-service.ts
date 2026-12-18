/**
 * Writes to the Susu contracts. Every call builds a Soroban transaction, asks
 * the wallet to sign it, and submits it. The real implementation, using the
 * generated contract clients and Freighter, arrives in feat/frontend-group-flows.
 */

export interface TransactionResult {
  hash: string;
  ledger: number;
}

export interface CreateCircleInput {
  /** Stellar Asset Contract address of the token, e.g. native XLM. */
  tokenAddress: string;
  /** Contribution per cycle, in the token's smallest unit. */
  contributionAmount: bigint;
  cycleDurationSecs: number;
  maxMembers: number;
}

export interface CreateCircleResult extends TransactionResult {
  /** Address of the newly deployed group contract. */
  circleAddress: string;
}

export interface SusuContractService {
  /** Factory: deploys a circle. The signer joins as its first member. */
  createCircle(input: CreateCircleInput): Promise<CreateCircleResult>;
  joinCircle(circleAddress: string): Promise<TransactionResult>;
  leaveCircle(circleAddress: string): Promise<TransactionResult>;
  /** Initiator only: starts the circle before it is full. */
  startCircle(circleAddress: string): Promise<TransactionResult>;
  contribute(circleAddress: string): Promise<TransactionResult>;
  /** Settles the current cycle once it is ready. Anyone may call it. */
  advanceCycle(circleAddress: string): Promise<TransactionResult>;
}
