'use client';

import { LogOut, Wallet } from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { shortenAddress, useWallet } from '@/components/providers/wallet-provider';

/** What the header button says and does, from the wallet and session state. */
export function sessionButtonState(
  session: Pick<ReturnType<typeof useSession>, 'status' | 'walletAddress' | 'isSigningIn'>,
  wallet: Pick<ReturnType<typeof useWallet>, 'address' | 'isConnecting'>,
): { label: string; action: 'sign-in' | 'sign-out' | null; signedIn: boolean } {
  if (wallet.isConnecting) return { label: 'Connecting...', action: null, signedIn: false };
  if (session.isSigningIn) return { label: 'Signing in...', action: null, signedIn: false };
  if (session.status === 'loading') return { label: 'Sign in', action: null, signedIn: false };
  if (session.status === 'signed-in' && session.walletAddress) {
    return { label: shortenAddress(session.walletAddress), action: 'sign-out', signedIn: true };
  }
  return {
    label: wallet.address ? 'Sign in' : 'Connect wallet',
    action: 'sign-in',
    signedIn: false,
  };
}

/**
 * The header's wallet button. Signed out, it connects a wallet and signs in
 * (one flow: picker, then a signature request). Signed in, it shows the
 * wallet and signs out.
 */
export function SessionButton() {
  const session = useSession();
  const wallet = useWallet();
  const { label, action, signedIn } = sessionButtonState(session, wallet);
  const name = signedIn ? `Sign out ${label}` : label;
  return (
    <button
      className="wallet-button"
      disabled={action === null}
      onClick={() => void (action === 'sign-out' ? session.signOut() : session.signIn())}
      title={session.error ?? wallet.error ?? (signedIn ? 'Sign out' : undefined)}
      // The text is hidden on phones, so name the button explicitly.
      aria-label={name}
    >
      {signedIn ? <LogOut size={16} aria-hidden /> : <Wallet size={16} aria-hidden />}
      <span>{label}</span>
    </button>
  );
}
