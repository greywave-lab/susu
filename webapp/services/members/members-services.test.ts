import { describe, expect, it, vi } from 'vitest';
import { buildSampleData, SAMPLE_CIRCLES, SAMPLE_WALLETS } from '@/lib/sample-data';
import { ApiMembersService } from '@/services/members/api-members-service';
import { MockMembersService } from '@/services/members/mock-members-service';

describe('ApiMembersService', () => {
  it('reads GET /members/:address', async () => {
    const get = vi.fn().mockResolvedValue({});
    await new ApiMembersService({ get, post: vi.fn() }).getWallet(SAMPLE_WALLETS.you);
    expect(get).toHaveBeenCalledWith(`/members/${SAMPLE_WALLETS.you}`);
  });
});

describe('MockMembersService', () => {
  it("returns the wallet's circles with its standing, and the circles it created", async () => {
    const overview = await new MockMembersService(buildSampleData()).getWallet(SAMPLE_WALLETS.you);

    expect(overview.walletAddress).toBe(SAMPLE_WALLETS.you);
    expect(overview.circles.map((c) => c.address).sort()).toEqual(
      [SAMPLE_CIRCLES.active, SAMPLE_CIRCLES.inviteOnly, SAMPLE_CIRCLES.completed].sort(),
    );
    expect(overview.circles[0].membership.walletAddress).toBe(SAMPLE_WALLETS.you);
    expect(overview.createdCircles.map((c) => c.address)).toEqual([SAMPLE_CIRCLES.inviteOnly]);
  });
});
