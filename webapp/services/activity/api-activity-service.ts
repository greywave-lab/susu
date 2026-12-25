import type { HttpClient } from '@/lib/api/http-client';
import type { ChainEvent } from '@/lib/domain/types';
import { ACTIVITY_LIMIT } from '@/lib/validation/rules';
import type { ActivityService, WalletActivityOptions } from '@/services/activity/activity-service';

/** Reads `GET /groups/:address/activity` and `GET /members/:address/activity`. */
export class ApiActivityService implements ActivityService {
  constructor(private readonly http: HttpClient) {}

  listCircleActivity(circleAddress: string, limit: number = ACTIVITY_LIMIT.default) {
    return this.http.get<ChainEvent[]>(
      `/groups/${encodeURIComponent(circleAddress)}/activity?limit=${limit}`,
    );
  }

  listWalletActivity(
    walletAddress: string,
    { limit = ACTIVITY_LIMIT.default, before }: WalletActivityOptions = {},
  ) {
    const query = new URLSearchParams({ limit: String(limit) });
    if (before !== undefined) query.set('before', String(before));
    return this.http.get<ChainEvent[]>(
      `/members/${encodeURIComponent(walletAddress)}/activity?${query}`,
    );
  }
}
