/**
 * The narrow slice of the generated contract clients (lib/contracts/generated)
 * that the webapp calls. The contract service depends on these interfaces, not
 * on the generated classes, so tests can pass a fake without an RPC server.
 *
 * Calling a method builds the transaction and simulates it (which is where
 * contract errors show up); `signAndSend` then asks the wallet to sign it,
 * submits it and waits for the result.
 */

/** What the SDK calls with each transaction to sign (`SignTransaction` in the SDK). */
export type SignTransactionFn = (
  xdr: string,
  options?: { networkPassphrase?: string; address?: string },
) => Promise<{ signedTxXdr: string; signerAddress?: string }>;

/** Progress callbacks while a signed transaction is sent (`Watcher` in the SDK). */
export interface SendWatcher {
  onSubmitted?(response?: { hash?: string }): void;
  onProgress?(response?: unknown): void;
}

/** A sent transaction: its hash, the ledger it landed in and the call's return value. */
export interface SentCall<T> {
  result: T;
  sendTransactionResponse?: { hash: string };
  getTransactionResponse?: { status: string; ledger?: number; txHash?: string };
}

/** A built and simulated contract call (`AssembledTransaction` in the SDK). */
export interface ContractCall<T> {
  /** The simulated return value. */
  result: T;
  signAndSend(options: {
    signTransaction: SignTransactionFn;
    watcher?: SendWatcher;
  }): Promise<SentCall<T>>;
}

/** `GroupConfig` as the generated client takes it: u64 and i128 as bigint. */
export interface GroupConfigArgs {
  token: string;
  contribution_amount: bigint;
  cycle_duration: bigint;
  max_members: number;
  first_due: bigint | undefined;
  invite_only: boolean;
}

export interface FactoryCalls {
  create_group(args: { initiator: string; config: GroupConfigArgs }): Promise<ContractCall<string>>;
}

export interface GroupCalls {
  join(args: { member: string }): Promise<ContractCall<null>>;
  leave(args: { member: string }): Promise<ContractCall<null>>;
  start(): Promise<ContractCall<null>>;
  contribute(args: { member: string }): Promise<ContractCall<null>>;
  advance(): Promise<ContractCall<null>>;
  invite(args: { members: string[] }): Promise<ContractCall<null>>;
  revoke_invite(args: { member: string }): Promise<ContractCall<null>>;
}

/** Builds clients whose transactions use `source` as the fee-paying account. */
export interface SusuClients {
  factory(source: string): FactoryCalls;
  group(circleAddress: string, source: string): GroupCalls;
}

export interface SusuClientsConfig {
  rpcUrl: string;
  networkPassphrase: string;
  factoryContractId: string;
}

/**
 * The real clients, generated from the contracts' wasm by
 * `pnpm contracts:bindings`. Loaded on first use, so the Stellar SDK stays out
 * of the initial page bundle.
 */
export function createSusuClients(config: SusuClientsConfig): Promise<SusuClients> {
  return Promise.all([import('./generated/factory'), import('./generated/group')]).then(
    ([factory, group]) => {
      const options = (contractId: string, publicKey: string) => ({
        contractId,
        publicKey,
        rpcUrl: config.rpcUrl,
        networkPassphrase: config.networkPassphrase,
        allowHttp: config.rpcUrl.startsWith('http://'),
      });
      return {
        factory: (source) =>
          new factory.Client(options(config.factoryContractId, source)) as unknown as FactoryCalls,
        group: (circleAddress, source) =>
          new group.Client(options(circleAddress, source)) as unknown as GroupCalls,
      };
    },
  );
}
