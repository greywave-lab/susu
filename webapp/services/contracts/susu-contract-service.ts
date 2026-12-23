/**
 * Writes to the Susu contracts, one method per contract call. Every call
 * builds a Soroban transaction, asks the wallet to sign it, and submits it.
 * The real implementation, using generated contract clients and the wallet
 * kit, arrives in feat/frontend-group-flows; until then the mock is used.
 */

export interface TransactionResult {
  hash: string;
  ledger: number;
}

/** `GroupConfig` in the contracts. */
export interface CreateCircleInput {
  /** Stellar Asset Contract address of the token, e.g. native XLM. */
  tokenAddress: string;
  /** Contribution per cycle (and each member's stake), in the token's smallest unit. */
  contributionAmount: bigint;
  cycleDurationSecs: number;
  /** 2 to 12. */
  maxMembers: number;
  /** When cycle 1's contributions are due: in the future, at most a year ahead. */
  firstDue?: Date;
  /** Only invited wallets may join. */
  inviteOnly: boolean;
}

export interface CreateCircleResult extends TransactionResult {
  /** Address of the newly deployed group contract. */
  circleAddress: string;
}

export interface SusuContractService {
  /** Factory `create_group`: deploys a circle; the signer joins first and locks a stake. */
  createCircle(input: CreateCircleInput): Promise<CreateCircleResult>;
  /** `join`: locks a stake equal to one contribution. */
  joinCircle(circleAddress: string): Promise<TransactionResult>;
  /** `leave`: before the start; refunds the stake. */
  leaveCircle(circleAddress: string): Promise<TransactionResult>;
  /** `start`: the creator any time with 2+ members; anyone once the first due date passed. */
  startCircle(circleAddress: string): Promise<TransactionResult>;
  /** `contribute`: pays the current cycle. */
  contribute(circleAddress: string): Promise<TransactionResult>;
  /** `advance`: settles the current cycle once it is ready. Anyone may call it. */
  advanceCycle(circleAddress: string): Promise<TransactionResult>;
  /** `invite`: the creator lets up to 20 wallets join an invite-only circle. */
  inviteMembers(circleAddress: string, members: string[]): Promise<TransactionResult>;
  /** `revoke_invite`: the creator withdraws an invite. */
  revokeInvite(circleAddress: string, member: string): Promise<TransactionResult>;
}
