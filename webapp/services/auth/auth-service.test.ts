import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import type { HttpClient } from '@/lib/api/http-client';
import { ApiAuthService } from '@/services/auth/auth-service';
import { challenge, signedIn, WALLET } from '@/test/fixtures/session';

function fakeHttp(overrides: Partial<HttpClient> = {}) {
  return {
    get: vi.fn().mockResolvedValue(undefined),
    post: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  } satisfies HttpClient;
}

describe('ApiAuthService', () => {
  it('asks for a challenge for the address', async () => {
    const http = fakeHttp({ post: vi.fn().mockResolvedValue(challenge()) });

    await expect(new ApiAuthService(http).challenge(WALLET)).resolves.toEqual(challenge());
    expect(http.post).toHaveBeenCalledWith('auth/challenge', { address: WALLET });
  });

  it('sends the signed challenge as `transaction`', async () => {
    const http = fakeHttp({ post: vi.fn().mockResolvedValue(signedIn()) });

    await expect(new ApiAuthService(http).verify('signed-xdr')).resolves.toEqual(signedIn());
    expect(http.post).toHaveBeenCalledWith('auth/verify', { transaction: 'signed-xdr' });
  });

  it('reads the session, and treats 401 as signed out', async () => {
    const session = { walletAddress: WALLET, profile: null };
    const signedInHttp = fakeHttp({ get: vi.fn().mockResolvedValue(session) });
    await expect(new ApiAuthService(signedInHttp).me()).resolves.toEqual(session);
    expect(signedInHttp.get).toHaveBeenCalledWith('auth/me');

    const signedOutHttp = fakeHttp({
      get: vi.fn().mockRejectedValue(new ApiError('Not signed in', 401)),
    });
    await expect(new ApiAuthService(signedOutHttp).me()).resolves.toBeNull();
  });

  it('passes on other errors from the session check', async () => {
    const http = fakeHttp({ get: vi.fn().mockRejectedValue(new ApiError('Network error', 0)) });

    await expect(new ApiAuthService(http).me()).rejects.toThrow('Network error');
  });

  it('logs out', async () => {
    const http = fakeHttp();

    await new ApiAuthService(http).logout();
    expect(http.post).toHaveBeenCalledWith('auth/logout');
  });
});
