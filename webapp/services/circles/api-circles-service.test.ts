import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import type { HttpClient } from '@/lib/api/http-client';
import { ApiCirclesService } from '@/services/circles/api-circles-service';

function fakeHttp(get: HttpClient['get']): HttpClient {
  return { get, post: vi.fn() };
}

describe('ApiCirclesService', () => {
  it('lists circles from GET /groups', async () => {
    const get = vi.fn().mockResolvedValue([]);
    await new ApiCirclesService(fakeHttp(get)).listCircles();
    expect(get).toHaveBeenCalledWith('/groups?limit=100');
  });

  it('reads one circle and its invites, encoding the address', async () => {
    const get = vi.fn().mockResolvedValue({});
    const service = new ApiCirclesService(fakeHttp(get));

    await service.getCircle('a/b');
    await service.listInvites('a/b');

    expect(get).toHaveBeenNthCalledWith(1, '/groups/a%2Fb');
    expect(get).toHaveBeenNthCalledWith(2, '/groups/a%2Fb/invites');
  });

  it('returns null for an unknown circle or a malformed address', async () => {
    for (const status of [404, 400]) {
      const get = vi.fn().mockRejectedValue(new ApiError('nope', status));
      await expect(new ApiCirclesService(fakeHttp(get)).getCircle('x')).resolves.toBeNull();
    }
  });

  it('passes other errors through', async () => {
    const get = vi.fn().mockRejectedValue(new ApiError('Boom', 500));
    await expect(new ApiCirclesService(fakeHttp(get)).getCircle('x')).rejects.toMatchObject({
      status: 500,
    });
  });
});
