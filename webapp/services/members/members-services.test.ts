import { describe, expect, it, vi } from 'vitest';
import { ApiMembersService } from '@/services/members/api-members-service';
import { PROFILE_WALLET } from '@/test/fixtures/profile';

describe('ApiMembersService', () => {
  it('reads GET /members/:address', async () => {
    const get = vi.fn().mockResolvedValue({});
    await new ApiMembersService({ get, post: vi.fn() }).getWallet(PROFILE_WALLET);
    expect(get).toHaveBeenCalledWith(`/members/${PROFILE_WALLET}`);
  });
});
