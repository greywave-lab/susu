import { buildSampleData, type SampleData } from '@/lib/sample-data';
import type { CirclesService } from '@/services/circles/circles-service';

/** Serves the sample circles, as the backend would. */
export class MockCirclesService implements CirclesService {
  constructor(private readonly data: SampleData = buildSampleData()) {}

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
