import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionButton, sessionButtonState } from '@/components/layout/session-button';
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

const SHORT = 'GDMV...IQED';

describe('sessionButtonState', () => {
  const signedOut = { status: 'signed-out' as const, walletAddress: null, isSigningIn: false };
  const noWallet = { address: null, isConnecting: false };

  it('asks to connect a wallet, or to sign in with the connected one', () => {
    expect(sessionButtonState(signedOut, noWallet)).toEqual({
      label: 'Connect wallet',
      action: 'sign-in',
      signedIn: false,
    });
    expect(sessionButtonState(signedOut, { address: WALLET, isConnecting: false }).label).toBe(
      'Sign in',
    );
  });

  it('is busy while loading, connecting or signing in', () => {
    expect(sessionButtonState({ ...signedOut, status: 'loading' }, noWallet).action).toBeNull();
    expect(sessionButtonState(signedOut, { address: null, isConnecting: true }).label).toBe(
      'Connecting...',
    );
    expect(sessionButtonState({ ...signedOut, isSigningIn: true }, noWallet).label).toBe(
      'Signing in...',
    );
  });

  it('shows the signed-in wallet and offers sign-out', () => {
    expect(
      sessionButtonState(
        { status: 'signed-in', walletAddress: WALLET, isSigningIn: false },
        noWallet,
      ),
    ).toEqual({ label: SHORT, action: 'sign-out', signedIn: true });
  });
});

describe('SessionButton', () => {
  it('signs in with the wallet, then signs out', async () => {
    const auth = fakeAuthService();
    const signer = fakeSigner();
    render(<SessionButton />, { wrapper: sessionWrapper({ auth, signer }) });

    await userEvent.click(await screen.findByRole('button', { name: 'Connect wallet' }));

    const signOut = await screen.findByRole('button', { name: `Sign out ${SHORT}` });
    expect(signer.signTransaction).toHaveBeenCalledTimes(1);
    expect(auth.verify).toHaveBeenCalledWith('signed:challenge-xdr');

    await userEvent.click(signOut);
    await waitFor(() => expect(auth.logout).toHaveBeenCalled());
    expect(await screen.findByRole('button', { name: 'Connect wallet' })).toBeEnabled();
  });

  it('shows why sign-in failed', async () => {
    const auth = fakeAuthService();
    const signer = fakeSigner();
    signer.signTransaction.mockRejectedValue({ code: -3, message: 'User declined the request' });
    render(<SessionButton />, { wrapper: sessionWrapper({ auth, signer }) });

    await userEvent.click(await screen.findByRole('button', { name: 'Connect wallet' }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Sign in' })).toHaveAttribute(
        'title',
        'User declined the request',
      ),
    );
  });
});
