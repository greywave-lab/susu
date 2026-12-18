import type { ActivityEntry } from '@/lib/domain/types';
import { sampleActivity } from '@/lib/sample-data';
import type { ActivityService } from '@/services/activity/activity-service';

/**
 * Serves sample activity until the backend is live. Every circle shows the
 * same sample feed, as the original demo screens did.
 */
export class MockActivityService implements ActivityService {
  constructor(private readonly entries: ActivityEntry[] = sampleActivity) {}

  async listMyActivity() {
    return [...this.entries];
  }

  async listCircleActivity(circleId: string) {
    return this.entries.map((entry) => ({ ...entry, circleId }));
  }
}
