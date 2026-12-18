import { describe, expect, it, vi } from 'vitest';
import { sampleActivity } from '@/lib/sample-data';
import { ApiActivityService } from '@/services/activity/api-activity-service';
import { MockActivityService } from '@/services/activity/mock-activity-service';

describe('ApiActivityService', () => {
  it('reads the member’s feed and a circle’s feed from the backend', async () => {
    const get = vi.fn().mockResolvedValue([]);
    const service = new ApiActivityService({ get, post: vi.fn() });

    await service.listMyActivity();
    await service.listCircleActivity('C 1');

    expect(get).toHaveBeenNthCalledWith(1, '/me/activity');
    expect(get).toHaveBeenNthCalledWith(2, '/groups/C%201/activity');
  });
});

describe('MockActivityService', () => {
  it('serves the sample feed', async () => {
    await expect(new MockActivityService().listMyActivity()).resolves.toEqual(sampleActivity);
  });

  it('tags the sample feed with the requested circle', async () => {
    const entries = await new MockActivityService().listCircleActivity('circle-09');
    expect(entries.every((entry) => entry.circleId === 'circle-09')).toBe(true);
  });
});
