import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import type { AuthChallenge, SignedIn } from '@/lib/domain/session';
import type { AuthService } from '@/services/auth/auth-service';
import { signInErrorMessage, signInWithWallet } from '@/services/auth/sign-in';
import type { WalletSigner } from '@/services/wallet/wallet-signer';
import { fakeAuthService, fakeSigner, signedIn, WALLET } from '@/test/fixtures/session';

describe('signInWithWallet', () => {
  it('signs the challenge for the network it names and sends it back', async () => {
    const auth = fakeAuthService();
    const signer = fakeSigner();

    await expect(signInWithWallet(WALLET, { auth, signer })).resolves.toEqual(signedIn());

    expect(auth.challenge).toHaveBeenCalledWith(WALLET);
    expect(signer.signTransaction).toHaveBeenCalledWith('challenge-xdr', {
      address: WALLET,
      networkPassphrase: 'Test SDF Network ; September 2015',
    });
    expect(auth.verify).toHaveBeenCalledWith('signed:challenge-xdr');
  });

  it('stops before verifying when the wallet refuses to sign', async () => {
    const auth = fakeAuthService();
    const signer: WalletSigner = {
      signTransaction: vi.fn().mockRejectedValue({ code: -1, message: 'User declined' }),
    };

    await expect(signInWithWallet(WALLET, { auth, signer })).rejects.toEqual({
      code: -1,
      message: 'User declined',
    });
    expect(auth.verify).not.toHaveBeenCalled();
  });

  it('does not ask the wallet to sign when the challenge request fails', async () => {
    const auth: AuthService = {
      ...fakeAuthService(),
      challenge: vi.fn<(address: string) => Promise<AuthChallenge>>(() =>
        Promise.reject(new ApiError('Too many requests.', 429)),
      ),
    };
    const signer = fakeSigner();

    await expect(signInWithWallet(WALLET, { auth, signer })).rejects.toThrow('Too many requests.');
    expect(signer.signTransaction).not.toHaveBeenCalled();
  });

  it('passes on a rejected signature from the backend', async () => {
    const auth: AuthService = {
      ...fakeAuthService(),
      verify: vi.fn<(xdr: string) => Promise<SignedIn>>(() =>
        Promise.reject(new ApiError('Invalid challenge: bad signature', 401)),
      ),
    };

    await expect(signInWithWallet(WALLET, { auth, signer: fakeSigner() })).rejects.toThrow(
      'Invalid challenge: bad signature',
    );
  });
});

describe('signInErrorMessage', () => {
  it('reads Errors, kit rejections, and falls back otherwise', () => {
    expect(signInErrorMessage(new Error('Nope'))).toBe('Nope');
    expect(signInErrorMessage({ code: -3, message: 'User declined' })).toBe('User declined');
    expect(signInErrorMessage(undefined)).toBe('Sign-in failed. Please try again.');
  });
});
