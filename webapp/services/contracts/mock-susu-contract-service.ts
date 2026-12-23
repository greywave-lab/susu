import type {
  CreateCircleInput,
  CreateCircleResult,
  SusuContractService,
  TransactionResult,
} from '@/services/contracts/susu-contract-service';

/** What a mock `createCircle` returns: the sample invite-only circle, so the link works. */
export const MOCK_CREATED_CIRCLE = 'CB7IKQJQRDCJYSD7DHXYWVKP72TYE2PKVWYWQCMPLKB5AGMAGUIU6QN6';

/**
 * Pretends to submit transactions, for demos and tests before the wallet is
 * wired in. Returns deterministic, obviously fake hashes and records calls.
 */
export class MockSusuContractService implements SusuContractService {
  readonly calls: { method: keyof SusuContractService; args: unknown[] }[] = [];
  private sequence = 0;

  async createCircle(input: CreateCircleInput): Promise<CreateCircleResult> {
    const result = this.record('createCircle', [input]);
    return { ...result, circleAddress: MOCK_CREATED_CIRCLE };
  }

  async joinCircle(circleAddress: string) {
    return this.record('joinCircle', [circleAddress]);
  }

  async leaveCircle(circleAddress: string) {
    return this.record('leaveCircle', [circleAddress]);
  }

  async startCircle(circleAddress: string) {
    return this.record('startCircle', [circleAddress]);
  }

  async contribute(circleAddress: string) {
    return this.record('contribute', [circleAddress]);
  }

  async advanceCycle(circleAddress: string) {
    return this.record('advanceCycle', [circleAddress]);
  }

  async inviteMembers(circleAddress: string, members: string[]) {
    return this.record('inviteMembers', [circleAddress, members]);
  }

  async revokeInvite(circleAddress: string, member: string) {
    return this.record('revokeInvite', [circleAddress, member]);
  }

  private record(method: keyof SusuContractService, args: unknown[]): TransactionResult {
    this.calls.push({ method, args });
    this.sequence += 1;
    return { hash: `mock-tx-${this.sequence}`, ledger: 1_000_000 + this.sequence };
  }
}
