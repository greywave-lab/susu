import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import type { HttpClient } from '@/lib/api/http-client';
import { ApiCirclesService } from '@/services/circles/api-circles-service';
import type { CircleDto } from '@/services/circles/circle-dto';

const dto: CircleDto = {
  address: 'CCIRCLE1',
  name: 'Family',
  memberCount: 3,
  contributionAmount: '100000000',
  tokenSymbol: 'XLM',
  nextPayoutAt: null,
  isYourTurn: false,
};

function fakeHttp(get: HttpClient['get']): HttpClient {
  return { get, post: vi.fn() };
}

describe('ApiCirclesService', () => {
  it('lists the member’s circles from /me/groups', async () => {
    const get = vi.fn().mockResolvedValue([dto]);
    const service = new ApiCirclesService(fakeHttp(get));

    const circles = await service.listMyCircles();

    expect(get).toHaveBeenCalledWith('/me/groups');
    expect(circles).toHaveLength(1);
    expect(circles[0]).toMatchObject({ id: 'CCIRCLE1', name: 'Family', amountLabel: '10 XLM' });
  });

  it('reads one circle and encodes its id', async () => {
    const get = vi.fn().mockResolvedValue(dto);
    const service = new ApiCirclesService(fakeHttp(get));

    await service.getCircle('a/b');

    expect(get).toHaveBeenCalledWith('/groups/a%2Fb');
  });

  it('returns null when the circle does not exist', async () => {
    const get = vi.fn().mockRejectedValue(new ApiError('Not found', 404));
    const service = new ApiCirclesService(fakeHttp(get));

    await expect(service.getCircle('missing')).resolves.toBeNull();
  });

  it('passes other errors through', async () => {
    const get = vi.fn().mockRejectedValue(new ApiError('Boom', 500));
    const service = new ApiCirclesService(fakeHttp(get));

    await expect(service.getCircle('x')).rejects.toMatchObject({ status: 500 });
  });
});
