import { describe, expect, it, vi } from 'vitest';
import type { HttpClient } from '@/lib/api/http-client';
import type { ChainEvent } from '@/lib/domain/types';
import { buildSampleData, SAMPLE_CIRCLES } from '@/lib/sample-data';
import { ApiActivityService } from '@/services/activity/api-activity-service';
import { MockActivityService } from '@/services/activity/mock-activity-service';

const ev = (circle: string, ledger: number) =>
  ({ circleAddress: circle, ledger, eventIndex: 0 }) as ChainEvent;

describe('ApiActivityService', () => {
  it("reads a circle's feed", async () => {
    const get = vi.fn().mockResolvedValue([]);
    await new ApiActivityService({ get, post: vi.fn() }).listCircleActivity('C 1', 20);
    expect(get).toHaveBeenCalledWith('/groups/C%201/activity?limit=20');
  });

  it('merges several circles newest first, once per circle', async () => {
    const get = vi.fn(async (path: string) =>
      path.startsWith('/groups/A') ? [ev('A', 5), ev('A', 1)] : [ev('B', 3)],
    ) as unknown as HttpClient['get'];
    const merged = await new ApiActivityService({ get, post: vi.fn() }).listActivityFor([
      'A',
      'B',
      'A',
    ]);

    expect(get).toHaveBeenCalledTimes(2);
    expect(merged.map((e) => e.ledger)).toEqual([5, 3, 1]);
  });
});

describe('MockActivityService', () => {
  const service = new MockActivityService(buildSampleData());

  it("serves one circle's events, newest first", async () => {
    const events = await service.listCircleActivity(SAMPLE_CIRCLES.active);
    expect(events.length).toBeGreaterThan(5);
    expect(events.every((e) => e.circleAddress === SAMPLE_CIRCLES.active)).toBe(true);
    expect(events[0].ledger).toBeGreaterThan(events[events.length - 1].ledger);
  });

  it('merges several circles', async () => {
    const events = await service.listActivityFor([SAMPLE_CIRCLES.active, SAMPLE_CIRCLES.open]);
    expect(new Set(events.map((e) => e.circleAddress))).toEqual(
      new Set([SAMPLE_CIRCLES.active, SAMPLE_CIRCLES.open]),
    );
  });
});
