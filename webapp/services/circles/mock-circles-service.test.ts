import { describe, expect, it } from 'vitest';
import { sampleCircles } from '@/lib/sample-data';
import { MockCirclesService } from '@/services/circles/mock-circles-service';

describe('MockCirclesService', () => {
  it('lists the sample circles', async () => {
    await expect(new MockCirclesService().listMyCircles()).resolves.toEqual(sampleCircles);
  });

  it('finds a circle by id', async () => {
    const circle = await new MockCirclesService().getCircle('circle-02');
    expect(circle?.name).toBe('The Builders Fund');
  });

  it('falls back to the first circle for unknown ids, like the original demo', async () => {
    const circle = await new MockCirclesService().getCircle('any-invite-code');
    expect(circle).toEqual(sampleCircles[0]);
  });

  it('returns null when it has no circles at all', async () => {
    await expect(new MockCirclesService([]).getCircle('x')).resolves.toBeNull();
  });
});
