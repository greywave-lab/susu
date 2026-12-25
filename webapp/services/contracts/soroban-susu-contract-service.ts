import type { ContractCall, SignTransactionFn, SusuClients } from '@/lib/contracts/clients';
import { ContractCallError, toContractCallError, type ContractName } from '@/lib/contracts/errors';
import type {
  CreateCircleInput,
  CreateCircleResult,
  SusuContractService,
  TransactionResult,
  TxOptions,
} from '@/services/contracts/susu-contract-service';
import type { WalletSigner } from '@/services/wallet/wallet-signer';

export interface SorobanSusuContractServiceDeps {
  /** The generated clients, loaded lazily (they pull in the Stellar SDK). */
  clients: () => Promise<SusuClients>;
  signer: WalletSigner;
  networkPassphrase: string;
  /** The connected wallet, which signs and pays for every call. Null when none is connected. */
  getAddress: () => Promise<string | null>;
}

/**
 * Sends the Susu contract calls through the generated clients, signed by the
 * connected wallet. Each call: simulate → wallet signs → submit → wait for a
 * ledger, reporting each phase through `options.onPhase`.
 */
export class SorobanSusuContractService implements SusuContractService {
  constructor(private readonly deps: SorobanSusuContractServiceDeps) {}

  async createCircle(input: CreateCircleInput, options?: TxOptions): Promise<CreateCircleResult> {
    const { result, ...tx } = await this.send<string>('factory', options, async (clients, source) =>
      clients.factory(source).create_group({
        initiator: source,
        config: {
          token: input.tokenAddress,
          contribution_amount: input.contributionAmount,
          cycle_duration: BigInt(input.cycleDurationSecs),
          max_members: input.maxMembers,
          first_due: input.firstDue
            ? BigInt(Math.floor(input.firstDue.getTime() / 1000))
            : undefined,
          invite_only: input.inviteOnly,
        },
      }),
    );
    return { ...tx, circleAddress: result };
  }

  joinCircle(circleAddress: string, options?: TxOptions) {
    return this.groupCall(circleAddress, options, (group, member) => group.join({ member }));
  }

  leaveCircle(circleAddress: string, options?: TxOptions) {
    return this.groupCall(circleAddress, options, (group, member) => group.leave({ member }));
  }

  startCircle(circleAddress: string, options?: TxOptions) {
    return this.groupCall(circleAddress, options, (group) => group.start());
  }

  contribute(circleAddress: string, options?: TxOptions) {
    return this.groupCall(circleAddress, options, (group, member) => group.contribute({ member }));
  }

  advanceCycle(circleAddress: string, options?: TxOptions) {
    return this.groupCall(circleAddress, options, (group) => group.advance());
  }

  inviteMembers(circleAddress: string, members: string[], options?: TxOptions) {
    return this.groupCall(circleAddress, options, (group) => group.invite({ members }));
  }

  revokeInvite(circleAddress: string, member: string, options?: TxOptions) {
    return this.groupCall(circleAddress, options, (group) => group.revoke_invite({ member }));
  }

  private async groupCall(
    circleAddress: string,
    options: TxOptions | undefined,
    build: (group: ReturnType<SusuClients['group']>, source: string) => Promise<ContractCall<null>>,
  ): Promise<TransactionResult> {
    const { result: _result, ...tx } = await this.send<null>('group', options, (clients, source) =>
      build(clients.group(circleAddress, source), source),
    );
    return tx;
  }

  private async send<T>(
    contract: ContractName,
    options: TxOptions | undefined,
    build: (clients: SusuClients, source: string) => Promise<ContractCall<T>>,
  ): Promise<TransactionResult & { result: T }> {
    const onPhase = options?.onPhase ?? (() => {});
    const source = await this.deps.getAddress().catch(() => null);
    if (!source) {
      throw new ContractCallError('Connect a wallet to sign this transaction.', 'no-wallet');
    }
    try {
      onPhase('simulating');
      const call = await build(await this.deps.clients(), source);

      const signTransaction: SignTransactionFn = async (xdr) => {
        onPhase('signing');
        const signedTxXdr = await this.deps.signer.signTransaction(xdr, {
          address: source,
          networkPassphrase: this.deps.networkPassphrase,
        });
        onPhase('submitting');
        return { signedTxXdr, signerAddress: source };
      };
      const sent = await call.signAndSend({
        signTransaction,
        watcher: { onSubmitted: () => onPhase('confirming') },
      });

      const response = sent.getTransactionResponse;
      const hash = sent.sendTransactionResponse?.hash ?? response?.txHash;
      if (!hash || (response && response.status !== 'SUCCESS')) {
        throw new Error(`The transaction failed${response ? ` (${response.status})` : ''}.`);
      }
      return { hash, ledger: response?.ledger ?? 0, result: sent.result };
    } catch (error) {
      throw toContractCallError(error, contract);
    }
  }
}
