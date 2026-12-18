import { ApiError } from '@/lib/api/errors';
import type { HttpClient } from '@/lib/api/http-client';
import type { CirclesService } from '@/services/circles/circles-service';
import { type CircleDto, toCircleSummary } from '@/services/circles/circle-dto';

/** Reads circles from the backend. Endpoints are provisional until feat/backend-groups-api. */
export class ApiCirclesService implements CirclesService {
  constructor(private readonly http: HttpClient) {}

  async listMyCircles() {
    const circles = await this.http.get<CircleDto[]>('/me/groups');
    return circles.map((dto) => toCircleSummary(dto));
  }

  async getCircle(id: string) {
    try {
      const dto = await this.http.get<CircleDto>(`/groups/${encodeURIComponent(id)}`);
      return toCircleSummary(dto);
    } catch (error) {
      if (error instanceof ApiError && error.isNotFound) return null;
      throw error;
    }
  }
}
