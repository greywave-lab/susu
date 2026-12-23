import { ApiError } from '@/lib/api/errors';
import type { HttpClient } from '@/lib/api/http-client';
import type { Circle, GroupDetail, Invite } from '@/lib/domain/types';
import type { CirclesService } from '@/services/circles/circles-service';

/** Reads circles from the backend (`GET /groups`, `/groups/:address`, `/groups/:address/invites`). */
export class ApiCirclesService implements CirclesService {
  constructor(private readonly http: HttpClient) {}

  listCircles() {
    return this.http.get<Circle[]>('/groups?limit=100');
  }

  async getCircle(address: string) {
    try {
      return await this.http.get<GroupDetail>(`/groups/${encodeURIComponent(address)}`);
    } catch (error) {
      // 404: no such circle. 400: not a contract address at all.
      if (error instanceof ApiError && (error.isNotFound || error.status === 400)) return null;
      throw error;
    }
  }

  listInvites(address: string) {
    return this.http.get<Invite[]>(`/groups/${encodeURIComponent(address)}/invites`);
  }
}
