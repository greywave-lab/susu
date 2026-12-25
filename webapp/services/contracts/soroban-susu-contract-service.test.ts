import { describe, expect, it, vi } from 'vitest';
import type {
  ContractCall,
  FactoryCalls,
  GroupCalls,
  SendWatcher,
  SignTransactionFn,
  SusuClients,
} from '@/lib/contracts/clients';
import { ContractCallError } from '@/lib/contracts/errors';
import { SorobanSusuContractService } from '@/services/contracts/soroban-susu-contract-service';
import type { TxPhase } from '@/services/contracts/susu-contract-service';
import type { WalletSigner } from '@/services/wallet/wallet-signer';

const WALLET = 'GDMVDJJ5DS6LR4AV3ZLFWDIGGFRIJIRWY6JJXPYEO2F2SW4CD5XIIQED';
const CIRCLE = 'CBLOTTPHB3H7PWC6TLE7WDQXHBO5PCLPIZ7TQSAEOSGKVNLSMO5F2ZTV';
const PASSPHRASE = 'Test SDF Network ; September 2015';

/** A simulated call that "signs" with the given function and lands in ledger 42. */
function fakeCall<T>(result: T, hash = 'a1'.repeat(32)): ContractCall<T> {
  return {
    result,
    async signAndSend({
      signTransaction,
      watcher,
    }: {
      signTransaction: SignTransactionFn;
      watcher?: SendWatcher;
    }) {
      await signTransaction('AAAA-unsigned', { networkPassphrase: PASSPHRASE });
      watcher?.onSubmitted?.({ hash });
      return {
        result,
        sendTransactionResponse: { hash },
        getTransactionResponse: { status: 'SUCCESS', ledger: 42, txHash: hash },
      };
    },
  };
}

function setup({
  address = WALLET as string | null,
  factory = {} as Partial<FactoryCalls>,
  group = {} as Partial<GroupCalls>,
} = {}) {
  const groupCalls: GroupCalls = {
    join: vi.fn(async () => fakeCall(null)),
    leave: vi.fn(async () => fakeCall(null)),
    start: vi.fn(async () => fakeCall(null)),
    contribute: vi.fn(async () => fakeCall(null)),
    advance: vi.fn(async () => fakeCall(null)),
    invite: vi.fn(async () => fakeCall(null)),
    revoke_invite: vi.fn(async () => fakeCall(null)),
    ...group,
  };
  const factoryCalls: FactoryCalls = {
    create_group: vi.fn(async () => fakeCall(CIRCLE)),
    ...factory,
  };
  const clients: SusuClients = {
    factory: vi.fn(() => factoryCalls),
    group: vi.fn(() => groupCalls),
  };
  const signer: WalletSigner = { signTransaction: vi.fn(async () => 'AAAA-signed') };
  const service = new SorobanSusuContractService({
    clients: async () => clients,
    signer,
    networkPassphrase: PASSPHRASE,
    getAddress: async () => address,
  });
  return { service, clients, factoryCalls, groupCalls, signer };
}

describe('SorobanSusuContractService', () => {
  it('creates a circle through the factory, converting the terms to contract types', async () => {
    const { service, clients, factoryCalls, signer } = setup();
    const phases: TxPhase[] = [];

    const result = await service.createCircle(
      {
        tokenAddress: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
        contributionAmount: 500_000_000n,
        cycleDurationSecs: 604_800,
        maxMembers: 6,
        firstDue: new Date('2027-01-10T12:00:00.500Z'),
        inviteOnly: true,
      },
      { onPhase: (phase) => phases.push(phase) },
    );

    expect(clients.factory).toHaveBeenCalledWith(WALLET);
    expect(factoryCalls.create_group).toHaveBeenCalledWith({
      initiator: WALLET,
      config: {
        token: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
        contribution_amount: 500_000_000n,
        cycle_duration: 604_800n,
        max_members: 6,
        first_due: 1_799_582_400n,
        invite_only: true,
      },
    });
    expect(signer.signTransaction).toHaveBeenCalledWith('AAAA-unsigned', {
      address: WALLET,
      networkPassphrase: PASSPHRASE,
    });
    expect(result).toEqual({ hash: 'a1'.repeat(32), ledger: 42, circleAddress: CIRCLE });
    expect(phases).toEqual(['simulating', 'signing', 'submitting', 'confirming']);
  });

  it('leaves first_due unset when no date is given', async () => {
    const { service, factoryCalls } = setup();
    await service.createCircle({
      tokenAddress: 'CDLZ',
      contributionAmount: 1n,
      cycleDurationSecs: 60,
      maxMembers: 2,
      inviteOnly: false,
    });
    expect(vi.mocked(factoryCalls.create_group).mock.calls[0][0].config.first_due).toBeUndefined();
  });

  it('calls each group method on the circle, as the connected wallet', async () => {
    const { service, clients, groupCalls } = setup();

    await service.joinCircle(CIRCLE);
    await service.leaveCircle(CIRCLE);
    await service.startCircle(CIRCLE);
    await service.contribute(CIRCLE);
    await service.advanceCycle(CIRCLE);
    await service.inviteMembers(CIRCLE, [WALLET]);
    const revoked = await service.revokeInvite(CIRCLE, WALLET);

    expect(clients.group).toHaveBeenCalledWith(CIRCLE, WALLET);
    expect(groupCalls.join).toHaveBeenCalledWith({ member: WALLET });
    expect(groupCalls.leave).toHaveBeenCalledWith({ member: WALLET });
    expect(groupCalls.start).toHaveBeenCalled();
    expect(groupCalls.contribute).toHaveBeenCalledWith({ member: WALLET });
    expect(groupCalls.advance).toHaveBeenCalled();
    expect(groupCalls.invite).toHaveBeenCalledWith({ members: [WALLET] });
    expect(groupCalls.revoke_invite).toHaveBeenCalledWith({ member: WALLET });
    expect(revoked).toEqual({ hash: 'a1'.repeat(32), ledger: 42 });
  });

  it('refuses to build a transaction without a connected wallet', async () => {
    const { service, clients } = setup({ address: null });
    await expect(service.joinCircle(CIRCLE)).rejects.toMatchObject({
      kind: 'no-wallet',
      message: 'Connect a wallet to sign this transaction.',
    });
    expect(clients.group).not.toHaveBeenCalled();
  });

  it('maps a failed simulation to the contract’s error message', async () => {
    const { service, signer } = setup({
      group: {
        join: vi.fn(async () => {
          throw new Error('Transaction simulation failed: "HostError: Error(Contract, #10)"');
        }),
      },
    });
    const error = await service.joinCircle(CIRCLE).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ContractCallError);
    expect(error).toMatchObject({ kind: 'contract', code: 10 });
    expect(signer.signTransaction).not.toHaveBeenCalled();
  });

  it('maps factory errors with the factory’s codes', async () => {
    const { service } = setup({
      factory: {
        create_group: vi.fn(async () => {
          throw new Error('HostError: Error(Contract, #1)');
        }),
      },
    });
    await expect(
      service.createCircle({
        tokenAddress: 'CDLZ',
        contributionAmount: 1n,
        cycleDurationSecs: 60,
        maxMembers: 2,
        inviteOnly: false,
      }),
    ).rejects.toThrow(/paused/);
  });

  it('reports a wallet that declined to sign', async () => {
    const { service, signer } = setup();
    vi.mocked(signer.signTransaction).mockRejectedValue({
      code: -4,
      message: 'The user rejected this request.',
    });
    await expect(service.contribute(CIRCLE)).rejects.toMatchObject({ kind: 'wallet-declined' });
  });

  it('fails when the network reports the transaction failed', async () => {
    const { service } = setup({
      group: {
        advance: vi.fn(async () => ({
          result: null,
          signAndSend: async () => ({
            result: null,
            sendTransactionResponse: { hash: 'b2'.repeat(32) },
            getTransactionResponse: { status: 'FAILED', ledger: 7 },
          }),
        })),
      },
    });
    await expect(service.advanceCycle(CIRCLE)).rejects.toThrow('The transaction failed (FAILED).');
  });
});
