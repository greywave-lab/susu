import { newestFirst } from '@/lib/activity';
import { buildSampleData, type SampleData } from '@/lib/sample-data';
import type { ActivityService } from '@/services/activity/activity-service';

/** Serves the sample events, as the backend would. */
export class MockActivityService implements ActivityService {
  constructor(private readonly data: SampleData = buildSampleData()) {}

  async listCircleActivity(circleAddress: string, limit = 50) {
    return newestFirst(this.data.events.filter((e) => e.circleAddress === circleAddress)).slice(
      0,
      limit,
    );
  }

  async listActivityFor(circleAddresses: string[], limit = 50) {
    const wanted = new Set(circleAddresses);
    return newestFirst(
      this.data.events.filter((e) => e.circleAddress && wanted.has(e.circleAddress)),
    ).slice(0, limit);
  }
}
