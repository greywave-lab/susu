import { newestFirst } from '@/lib/activity';
import type { HttpClient } from '@/lib/api/http-client';
import type { ChainEvent } from '@/lib/domain/types';
import type { ActivityService } from '@/services/activity/activity-service';

/** Reads `GET /groups/:address/activity`, per circle. */
export class ApiActivityService implements ActivityService {
  constructor(private readonly http: HttpClient) {}

  listCircleActivity(circleAddress: string, limit = 50) {
    return this.http.get<ChainEvent[]>(
      `/groups/${encodeURIComponent(circleAddress)}/activity?limit=${limit}`,
    );
  }

  async listActivityFor(circleAddresses: string[], limit = 50) {
    const feeds = await Promise.all(
      [...new Set(circleAddresses)].map((address) => this.listCircleActivity(address, limit)),
    );
    return newestFirst(feeds.flat()).slice(0, limit);
  }
}
