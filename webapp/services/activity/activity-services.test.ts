import { describe, expect, it, vi } from 'vitest';
import { ApiActivityService } from '@/services/activity/api-activity-service';
import { PROFILE_WALLET } from '@/test/fixtures/profile';

describe('ApiActivityService', () => {
  it("reads a circle's feed", async () => {
    const get = vi.fn().mockResolvedValue([]);
    await new ApiActivityService({ get, post: vi.fn() }).listCircleActivity('C 1', 20);
    expect(get).toHaveBeenCalledWith('/groups/C%201/activity?limit=20');
  });

  it("reads a wallet's feed across its circles, 50 at a time by default", async () => {
    const get = vi.fn().mockResolvedValue([]);
    await new ApiActivityService({ get, post: vi.fn() }).listWalletActivity(PROFILE_WALLET);
    expect(get).toHaveBeenCalledWith(`/members/${PROFILE_WALLET}/activity?limit=50`);
  });

  it('pages back with `before`', async () => {
    const get = vi.fn().mockResolvedValue([]);
    await new ApiActivityService({ get, post: vi.fn() }).listWalletActivity(PROFILE_WALLET, {
      limit: 20,
      before: 6406100,
    });
    expect(get).toHaveBeenCalledWith(`/members/${PROFILE_WALLET}/activity?limit=20&before=6406100`);
  });
});
