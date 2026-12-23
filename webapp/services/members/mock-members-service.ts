import { buildSampleData, overviewFor, type SampleData } from '@/lib/sample-data';
import type { MembersService } from '@/services/members/members-service';

/** Serves a wallet's sample circles, as the backend would. */
export class MockMembersService implements MembersService {
  constructor(private readonly data: SampleData = buildSampleData()) {}

  async getWallet(address: string) {
    return overviewFor(this.data.groups, address);
  }
}
