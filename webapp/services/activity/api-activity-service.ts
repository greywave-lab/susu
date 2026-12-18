import type { HttpClient } from '@/lib/api/http-client';
import type { ActivityEntry } from '@/lib/domain/types';
import type { ActivityService } from '@/services/activity/activity-service';

/**
 * Reads activity from the backend. Endpoints and response shape are
 * provisional until feat/backend-groups-api.
 */
export class ApiActivityService implements ActivityService {
  constructor(private readonly http: HttpClient) {}

  listMyActivity() {
    return this.http.get<ActivityEntry[]>('/me/activity');
  }

  listCircleActivity(circleId: string) {
    return this.http.get<ActivityEntry[]>(`/groups/${encodeURIComponent(circleId)}/activity`);
  }
}
