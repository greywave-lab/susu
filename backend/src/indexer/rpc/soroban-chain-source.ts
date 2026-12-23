import { Injectable } from '@nestjs/common';
import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  Keypair,
  nativeToScVal,
  rpc,
  scValToNative,
  TransactionBuilder,
  type xdr,
} from '@stellar/stellar-sdk';
import { ChainSource, type EventQuery, type GroupSnapshot } from '../chain-source.js';
import { IndexerSettings } from '../indexer.settings.js';
import { decodeEvent, toCircleStatus, toJson } from './scval.js';

/** getEvents allows 5 filters of 5 contract ids each. */
const IDS_PER_FILTER = 5;
export const MAX_CONTRACTS_PER_QUERY = 25;

/** Splits contract ids into getEvents filters. */
export function eventFilters(contractIds: string[]): rpc.Api.EventFilter[] {
  if (contractIds.length > MAX_CONTRACTS_PER_QUERY) {
    throw new Error(`At most ${MAX_CONTRACTS_PER_QUERY} contracts per query`);
  }
  const filters: rpc.Api.EventFilter[] = [];
  for (let i = 0; i < contractIds.length; i += IDS_PER_FILTER) {
    filters.push({ type: 'contract', contractIds: contractIds.slice(i, i + IDS_PER_FILTER) });
  }
  return filters;
}

/** ChainSource over Soroban RPC. Reads contracts by simulating read-only calls. */
@Injectable()
export class SorobanChainSource extends ChainSource {
  private readonly server: rpc.Server;
  // Simulation needs a source account but never submits, so any key works.
  private readonly simulationSource = Keypair.random().publicKey();

  constructor(private readonly settings: IndexerSettings) {
    super();
    this.server = new rpc.Server(settings.rpcUrl, {
      allowHttp: settings.rpcUrl.startsWith('http://'),
    });
  }

  async ledgerWindow() {
    const health = await this.server.getHealth();
    return { oldest: health.oldestLedger, latest: health.latestLedger };
  }

  async events(query: EventQuery) {
    const filters = eventFilters(query.contractIds);
    const response = await this.server.getEvents(
      query.cursor !== undefined
        ? { filters, cursor: query.cursor, limit: query.limit }
        : { filters, startLedger: query.startLedger, limit: query.limit },
    );
    return {
      events: response.events.map(decodeEvent).filter((e) => e !== null),
      cursor: response.cursor,
      latestLedger: response.latestLedger,
    };
  }

  async readGroup(address: string): Promise<GroupSnapshot> {
    const [initiator, config, state, members] = await Promise.all([
      this.read(address, 'initiator'),
      this.read(address, 'config'),
      this.read(address, 'state'),
      this.read(address, 'members'),
    ]);
    const c = config as Record<string, unknown>;
    const s = state as Record<string, unknown>;
    const addresses = members as string[];

    const memberStates = await Promise.all(
      addresses.map(async (wallet) => {
        const m = (await this.read(
          address,
          'member',
          Address.fromString(wallet).toScVal(),
        )) as Record<string, unknown>;
        return {
          walletAddress: wallet,
          position: Number(m.position),
          stake: String(m.stake),
          paidOut: Boolean(m.paid_out),
          missedCount: Number(m.missed_count),
        };
      }),
    );

    const currentCycleNumber = Number(s.current_cycle);
    let currentCycle: GroupSnapshot['currentCycle'] = null;
    if (currentCycleNumber > 0) {
      const cy = (await this.read(
        address,
        'cycle',
        nativeToScVal(currentCycleNumber, { type: 'u32' }),
      )) as Record<string, unknown>;
      currentCycle = {
        number: Number(cy.number),
        recipient: String(cy.recipient),
        deadline: Number(cy.deadline),
        contributions: Number(cy.contributions),
        settled: Boolean(cy.settled),
        payout: String(cy.payout),
      };
    }

    return {
      initiator: String(initiator),
      config: {
        token: String(c.token),
        contributionAmount: String(c.contribution_amount),
        cycleDuration: Number(c.cycle_duration),
        maxMembers: Number(c.max_members),
        firstDue: c.first_due === null || c.first_due === undefined ? null : Number(c.first_due),
        inviteOnly: Boolean(c.invite_only),
      },
      state: {
        status: toCircleStatus(s.status),
        currentCycle: currentCycleNumber,
        memberCount: Number(s.member_count),
        startedAt: Number(s.started_at),
      },
      members: memberStates,
      currentCycle,
    };
  }

  async isInvited(circleAddress: string, wallet: string) {
    return Boolean(
      await this.read(circleAddress, 'is_invited', Address.fromString(wallet).toScVal()),
    );
  }

  /** Simulates a read-only call and returns its result as JSON. */
  private async read(contractId: string, method: string, ...args: xdr.ScVal[]) {
    const tx = new TransactionBuilder(new Account(this.simulationSource, '0'), {
      fee: BASE_FEE,
      networkPassphrase: this.settings.networkPassphrase,
    })
      .addOperation(new Contract(contractId).call(method, ...args))
      .setTimeout(30)
      .build();
    const result = await this.server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(result)) {
      throw new Error(`${method} on ${contractId} failed: ${result.error}`);
    }
    if (!result.result) throw new Error(`${method} on ${contractId} returned nothing`);
    return toJson(scValToNative(result.result.retval));
  }
}
