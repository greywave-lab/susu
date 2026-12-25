import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '@/components/providers/session-provider';
import { ApiError } from '@/lib/api/errors';
import type { SignedIn } from '@/lib/domain/session';
import { fakeAuthService, fakeSigner, WALLET } from '@/test/fixtures/session';
import { sessionWrapper } from '@/test/session-wrapper';

const walletService = vi.hoisted(() => ({
  connectWallet: vi.fn(),
  disconnectWallet: vi.fn(),
  getConnectedAddress: vi.fn(),
  onWalletAddressChange: vi.fn(),
}));
vi.mock('@/services/wallet/wallet-service', () => walletService);

beforeEach(() => {
  walletService.connectWallet.mockResolvedValue({ address: WALLET });
  walletService.disconnectWallet.mockResolvedValue(undefined);
  walletService.getConnectedAddress.mockResolvedValue(null);
  walletService.onWalletAddressChange.mockResolvedValue(() => {});
});

function renderSession(options: Parameters<typeof fakeAuthService>[0] = {}) {
  const auth = fakeAuthService(options);
  const signer = fakeSigner();
  const hook = renderHook(() => useSession(), { wrapper: sessionWrapper({ auth, signer }) });
  return { auth, signer, ...hook };
}

describe('SessionProvider', () => {
  it('starts loading, then reads the session cookie through the backend', async () => {
    const { result, auth } = renderSession({ session: { walletAddress: WALLET, profile: null } });

    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('signed-in'));
    expect(result.current.walletAddress).toBe(WALLET);
    expect(auth.me).toHaveBeenCalled();
  });

  it('is signed out when there is no session', async () => {
    const { result } = renderSession();

    await waitFor(() => expect(result.current.status).toBe('signed-out'));
    expect(result.current.walletAddress).toBeNull();
  });

  it('treats an unreachable backend as signed out', async () => {
    const auth = fakeAuthService();
    auth.me.mockRejectedValue(new ApiError('Network error: could not reach the server.', 0));
    const { result } = renderHook(() => useSession(), {
      wrapper: sessionWrapper({ auth, signer: fakeSigner() }),
    });

    await waitFor(() => expect(result.current.status).toBe('signed-out'));
  });

  it('connects a wallet, signs the challenge and signs in', async () => {
    const { result, auth, signer } = renderSession();
    await waitFor(() => expect(result.current.status).toBe('signed-out'));

    await act(() => result.current.signIn());

    expect(walletService.connectWallet).toHaveBeenCalledTimes(1);
    expect(auth.challenge).toHaveBeenCalledWith(WALLET);
    expect(signer.signTransaction).toHaveBeenCalledWith('challenge-xdr', {
      address: WALLET,
      networkPassphrase: 'Test SDF Network ; September 2015',
    });
    expect(auth.verify).toHaveBeenCalledWith('signed:challenge-xdr');
    expect(result.current.status).toBe('signed-in');
    expect(result.current.walletAddress).toBe(WALLET);
    expect(result.current.error).toBeNull();
  });

  it('uses the already-connected wallet without opening the picker', async () => {
    walletService.getConnectedAddress.mockResolvedValue(WALLET);
    const { result, auth } = renderSession();
    await waitFor(() => expect(result.current.status).toBe('signed-out'));
    // Wait for the provider to pick up the connected wallet.
    await waitFor(() => expect(walletService.getConnectedAddress).toHaveBeenCalled());
    await act(async () => {});

    await act(() => result.current.signIn());

    expect(walletService.connectWallet).not.toHaveBeenCalled();
    expect(auth.challenge).toHaveBeenCalledWith(WALLET);
    expect(result.current.status).toBe('signed-in');
  });

  it('stays signed out without an error when the user closes the picker', async () => {
    walletService.connectWallet.mockRejectedValue({
      code: -1,
      message: 'The user closed the modal.',
    });
    const { result, auth } = renderSession();
    await waitFor(() => expect(result.current.status).toBe('signed-out'));

    await act(() => result.current.signIn());

    expect(auth.challenge).not.toHaveBeenCalled();
    expect(result.current.status).toBe('signed-out');
    expect(result.current.error).toBeNull();
    expect(result.current.isSigningIn).toBe(false);
  });

  it('reports a declined signature and stays signed out', async () => {
    const auth = fakeAuthService();
    const signer = fakeSigner();
    signer.signTransaction.mockRejectedValue({ code: -3, message: 'User declined the request' });
    const { result } = renderHook(() => useSession(), {
      wrapper: sessionWrapper({ auth, signer }),
    });
    await waitFor(() => expect(result.current.status).toBe('signed-out'));

    await act(() => result.current.signIn());

    expect(auth.verify).not.toHaveBeenCalled();
    expect(result.current.status).toBe('signed-out');
    expect(result.current.error).toBe('User declined the request');
  });

  it('reports a challenge the backend rejected', async () => {
    const auth = fakeAuthService();
    auth.verify.mockImplementation((): Promise<SignedIn> =>
      Promise.reject(new ApiError('Invalid challenge: expired', 401)),
    );
    const { result } = renderHook(() => useSession(), {
      wrapper: sessionWrapper({ auth, signer: fakeSigner() }),
    });
    await waitFor(() => expect(result.current.status).toBe('signed-out'));

    await act(() => result.current.signIn());

    expect(result.current.status).toBe('signed-out');
    expect(result.current.error).toBe('Invalid challenge: expired');
  });

  it('signs out: clears the cookie and disconnects the wallet', async () => {
    const { result, auth } = renderSession({ session: { walletAddress: WALLET, profile: null } });
    await waitFor(() => expect(result.current.status).toBe('signed-in'));

    await act(() => result.current.signOut());

    expect(auth.logout).toHaveBeenCalled();
    expect(walletService.disconnectWallet).toHaveBeenCalled();
    expect(result.current.status).toBe('signed-out');
    expect(result.current.walletAddress).toBeNull();
  });

  it('refuses to be used outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useSession())).toThrow(
      'useSession must be used inside <SessionProvider>',
    );
  });
});
