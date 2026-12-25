import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SignInPrompt } from '@/components/layout/sign-in-prompt';
import { fakeAuthService, fakeSigner, WALLET } from '@/test/fixtures/session';
import { sessionWrapper } from '@/test/session-wrapper';

const navigation = vi.hoisted(() => ({
  search: '',
  replace: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ replace: navigation.replace }),
  useSearchParams: () => new URLSearchParams(navigation.search),
}));

const walletService = vi.hoisted(() => ({
  connectWallet: vi.fn(),
  disconnectWallet: vi.fn(),
  getConnectedAddress: vi.fn(),
  onWalletAddressChange: vi.fn(),
}));
vi.mock('@/services/wallet/wallet-service', () => walletService);

beforeEach(() => {
  navigation.search = '';
  walletService.connectWallet.mockResolvedValue({ address: WALLET });
  walletService.disconnectWallet.mockResolvedValue(undefined);
  walletService.getConnectedAddress.mockResolvedValue(null);
  walletService.onWalletAddressChange.mockResolvedValue(() => {});
});

function renderPrompt() {
  const auth = fakeAuthService();
  render(<SignInPrompt />, { wrapper: sessionWrapper({ auth, signer: fakeSigner() }) });
  return { auth };
}

describe('SignInPrompt', () => {
  it('stays hidden unless the proxy asked for sign-in', async () => {
    const { auth } = renderPrompt();

    await waitFor(() => expect(auth.me).toHaveBeenCalled());
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('offers sign-in, then returns to the page that needed it', async () => {
    navigation.search = 'signin=1&next=%2Fprofile';
    renderPrompt();

    expect(await screen.findByText('Sign in with your wallet to open that page.')).toBeVisible();
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith('/profile'));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('never sends people off-site after signing in', async () => {
    navigation.search = 'signin=1&next=%2F%2Fevil.example';
    renderPrompt();

    await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith('/'));
  });
});
