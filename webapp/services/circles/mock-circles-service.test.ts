import { describe, expect, it } from 'vitest';
import { buildSampleData, SAMPLE_CIRCLES } from '@/lib/sample-data';
import { MockCirclesService } from '@/services/circles/mock-circles-service';

describe('MockCirclesService', () => {
  const service = new MockCirclesService(buildSampleData(new Date('2027-01-10T00:00:00Z')));

  it('lists circles newest first, leaving out invite-only ones like the backend', async () => {
    const circles = await service.listCircles();
    expect(circles.map((c) => c.address)).not.toContain(SAMPLE_CIRCLES.inviteOnly);
    expect(circles.map((c) => c.address)).toContain(SAMPLE_CIRCLES.open);
    expect(circles[0]).not.toHaveProperty('members');
  });

  it('returns a circle with members and cycles, or null', async () => {
    const circle = await service.getCircle(SAMPLE_CIRCLES.active);
    expect(circle?.members).toHaveLength(4);
    expect(circle?.cycles).toHaveLength(2);
    await expect(service.getCircle('CUNKNOWN')).resolves.toBeNull();
  });

  it('returns the invites of an invite-only circle', async () => {
    expect(await service.listInvites(SAMPLE_CIRCLES.inviteOnly)).toHaveLength(3);
    expect(await service.listInvites(SAMPLE_CIRCLES.open)).toEqual([]);
  });
});
