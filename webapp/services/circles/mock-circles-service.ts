import type { CircleSummary } from '@/lib/domain/types';
import { sampleCircles } from '@/lib/sample-data';
import type { CirclesService } from '@/services/circles/circles-service';

/**
 * Serves sample circles until the backend is live. An unknown id falls back
 * to the first circle, as the original demo screens did, so invite links with
 * any code still show a circle.
 */
export class MockCirclesService implements CirclesService {
  constructor(private readonly circles: CircleSummary[] = sampleCircles) {}

  async listMyCircles() {
    return [...this.circles];
  }

  async getCircle(id: string) {
    return this.circles.find((circle) => circle.id === id) ?? this.circles[0] ?? null;
  }
}
