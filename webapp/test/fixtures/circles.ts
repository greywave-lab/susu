import type { SubscribeToLiveEvents } from '@/lib/api/live-events';
import { buildSampleData, type SampleData } from '@/lib/sample-data';
import type { Services } from '@/services';
import { MockActivityService } from '@/services/activity/mock-activity-service';
import type { CirclesService } from '@/services/circles/circles-service';
import type {
  CreateCircleInput,
  CreateCircleResult,
  SusuContractService,
  TransactionResult,
  TxOptions,
} from '@/services/contracts/susu-contract-service';
import { MockMembersService } from '@/services/members/mock-members-service';

/**
 * Test doubles for the circle screens: the backend mirror served from the
 * sample data, a contract service that records calls instead of sending
 * transactions, and a live stream that never fires.
 */

/** Serves the sample circles, as the backend would. */
export class InMemoryCirclesService implements CirclesService {
  constructor(readonly data: SampleData = buildSampleData()) {}

  async listCircles() {
    return this.data.groups
      .filter((group) => !group.inviteOnly)
      .map(({ members: _members, cycles: _cycles, ...circle }) => circle)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getCircle(address: string) {
    return this.data.groups.find((group) => group.address === address) ?? null;
  }

  async listInvites(address: string) {
    return [...(this.data.invites[address] ?? [])];
  }
}

/** What `FakeSusuContractService.createCircle` returns: the sample invite-only circle. */
export const FAKE_CREATED_CIRCLE = 'CB7IKQJQRDCJYSD7DHXYWVKP72TYE2PKVWYWQCMPLKB5AGMAGUIU6QN6';

/**
 * Records contract calls and resolves with a fake transaction after walking
 * through every phase. Set `failWith` to make the next calls reject.
 *
 * Given the sample data, it also plays the indexer: each successful call adds
 * an event with the transaction's hash to the circle's activity, so screens
 * waiting for the backend to catch up see it straight away.
 */
export class FakeSusuContractService implements SusuContractService {
  readonly calls: { method: keyof SusuContractService; args: unknown[] }[] = [];
  failWith: Error | null = null;
  private sequence = 0;

  constructor(private readonly data?: SampleData) {}

  async createCircle(input: CreateCircleInput, options?: TxOptions): Promise<CreateCircleResult> {
    const result = await this.record('createCircle', [input], options, FAKE_CREATED_CIRCLE);
    return { ...result, circleAddress: FAKE_CREATED_CIRCLE };
  }

  joinCircle(circleAddress: string, options?: TxOptions) {
    return this.record('joinCircle', [circleAddress], options);
  }

  leaveCircle(circleAddress: string, options?: TxOptions) {
    return this.record('leaveCircle', [circleAddress], options);
  }

  startCircle(circleAddress: string, options?: TxOptions) {
    return this.record('startCircle', [circleAddress], options);
  }

  contribute(circleAddress: string, options?: TxOptions) {
    return this.record('contribute', [circleAddress], options);
  }

  advanceCycle(circleAddress: string, options?: TxOptions) {
    return this.record('advanceCycle', [circleAddress], options);
  }

  inviteMembers(circleAddress: string, members: string[], options?: TxOptions) {
    return this.record('inviteMembers', [circleAddress, members], options);
  }

  revokeInvite(circleAddress: string, member: string, options?: TxOptions) {
    return this.record('revokeInvite', [circleAddress, member], options);
  }

  private async record(
    method: keyof SusuContractService,
    args: unknown[],
    options?: TxOptions,
    circle = args[0] as string,
  ): Promise<TransactionResult> {
    this.calls.push({ method, args });
    for (const phase of ['simulating', 'signing', 'submitting', 'confirming'] as const) {
      options?.onPhase?.(phase);
    }
    if (this.failWith) throw this.failWith;
    this.sequence += 1;
    const result = {
      hash: `${this.sequence}`.padStart(64, 'f'),
      ledger: 1_000_000 + this.sequence,
    };
    const template = this.data?.events.find((event) => event.circleAddress === circle);
    if (this.data && template) {
      this.data.events.push({ ...template, txHash: result.hash, ledger: result.ledger });
    }
    return result;
  }
}

/** A live stream that never sends anything. */
export const silentLive: { subscribe: SubscribeToLiveEvents } = { subscribe: () => () => {} };

/** Services for tests, all backed by one sample data set. */
export function fakeServices(overrides: Partial<Services> = {}): Services {
  const data = buildSampleData();
  return {
    dataSource: 'mock',
    circles: new InMemoryCirclesService(data),
    members: new MockMembersService(data),
    activity: new MockActivityService(data),
    contracts: new FakeSusuContractService(data),
    live: silentLive,
    ...overrides,
  };
}
