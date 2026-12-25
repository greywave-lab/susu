/**
 * Writes to the Susu contracts, one method per contract call. Every call
 * builds a Soroban transaction, simulates it, asks the wallet to sign it,
 * submits it and waits until it lands in a ledger. Failures reject with a
 * ContractCallError (lib/contracts/errors.ts) whose message is ready to show.
 */

export interface TransactionResult {
  hash: string;
  ledger: number;
}

/**
 * Where a transaction is: built and simulated, waiting for the wallet's
 * signature, sent to the network, then waiting for a ledger to include it.
 */
export type TxPhase = 'simulating' | 'signing' | 'submitting' | 'confirming';

export interface TxOptions {
  /** Called as the transaction moves through its phases, for progress UI. */
  onPhase?: (phase: TxPhase) => void;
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
  createCircle(input: CreateCircleInput, options?: TxOptions): Promise<CreateCircleResult>;
  /** `join`: locks a stake equal to one contribution. */
  joinCircle(circleAddress: string, options?: TxOptions): Promise<TransactionResult>;
  /** `leave`: before the start; refunds the stake. */
  leaveCircle(circleAddress: string, options?: TxOptions): Promise<TransactionResult>;
  /** `start`: the creator any time with 2+ members; anyone once the first due date passed. */
  startCircle(circleAddress: string, options?: TxOptions): Promise<TransactionResult>;
  /** `contribute`: pays the current cycle. */
  contribute(circleAddress: string, options?: TxOptions): Promise<TransactionResult>;
  /** `advance`: settles the current cycle once it is ready. Anyone may call it. */
  advanceCycle(circleAddress: string, options?: TxOptions): Promise<TransactionResult>;
  /** `invite`: the creator lets up to 20 wallets join an invite-only circle. */
  inviteMembers(
    circleAddress: string,
    members: string[],
    options?: TxOptions,
  ): Promise<TransactionResult>;
  /** `revoke_invite`: the creator withdraws an invite. */
  revokeInvite(
    circleAddress: string,
    member: string,
    options?: TxOptions,
  ): Promise<TransactionResult>;
}
