'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useWallet } from '@/components/providers/wallet-provider';
import { getApiBaseUrl } from '@/lib/api/config';
import { createHttpClient } from '@/lib/api/http-client';
import type { SessionStatus } from '@/lib/domain/session';
import type { UserProfile } from '@/lib/domain/types';
import { ApiAuthService, type AuthService } from '@/services/auth/auth-service';
import { signInErrorMessage, signInWithWallet } from '@/services/auth/sign-in';
import { kitWalletSigner, type WalletSigner } from '@/services/wallet/wallet-signer';

export interface SessionState {
  status: SessionStatus;
  /** The signed-in wallet, or null when signed out (or still loading). */
  walletAddress: string | null;
  profile: UserProfile | null;
  /** True while a sign-in is in progress (picker, signature, verification). */
  isSigningIn: boolean;
  /** Why the last sign-in or sign-out failed; cleared on the next try. */
  error: string | null;
  /**
   * Connects a wallet if none is connected, has it sign the backend's
   * challenge, and lets the backend set the session cookie. Resolves once
   * signed in, or once the user backs out (status stays 'signed-out').
   */
  signIn: () => Promise<void>;
  /** Clears the session cookie and disconnects the wallet. */
  signOut: () => Promise<void>;
  /** Re-reads who the session cookie belongs to. */
  refresh: () => Promise<void>;
}

const SessionContext = createContext<SessionState | null>(null);

export interface SessionProviderProps {
  children: ReactNode;
  /** Injected for tests. Defaults to the backend API through /api. */
  auth?: AuthService;
  /** Injected for tests. Defaults to the connected wallet, via the wallet kit. */
  signer?: WalletSigner;
}

/**
 * Who is signed in. The session is the backend's httpOnly cookie, so this
 * only ever asks the backend (`GET /auth/me`); nothing is kept in storage.
 * Must sit inside <WalletProvider>.
 */
export function SessionProvider({
  children,
  auth,
  signer = kitWalletSigner,
}: SessionProviderProps) {
  const wallet = useWallet();
  const authService = useMemo(
    () => auth ?? new ApiAuthService(createHttpClient({ baseUrl: getApiBaseUrl() })),
    [auth],
  );
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback(
    (session: { walletAddress: string; profile: UserProfile | null } | null) => {
      setWalletAddress(session?.walletAddress ?? null);
      setProfile(session?.profile ?? null);
      setStatus(session ? 'signed-in' : 'signed-out');
    },
    [],
  );

  const refresh = useCallback(async () => {
    try {
      apply(await authService.me());
    } catch {
      // Backend unreachable: treat as signed out; signing in will retry.
      apply(null);
    }
  }, [apply, authService]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const { address: connectedAddress, connect, disconnect } = wallet;

  const signIn = useCallback(async () => {
    setIsSigningIn(true);
    setError(null);
    try {
      const address = connectedAddress ?? (await connect());
      if (!address) return; // Picker closed, or connecting failed (the wallet reports why).
      const signedIn = await signInWithWallet(address, { auth: authService, signer });
      apply({ walletAddress: signedIn.walletAddress, profile: signedIn.profile });
    } catch (err) {
      setError(signInErrorMessage(err));
    } finally {
      setIsSigningIn(false);
    }
  }, [apply, authService, connect, connectedAddress, signer]);

  const signOut = useCallback(async () => {
    setError(null);
    try {
      await authService.logout();
      apply(null);
      await disconnect().catch(() => {});
    } catch (err) {
      setError(signInErrorMessage(err));
    }
  }, [apply, authService, disconnect]);

  const value = useMemo<SessionState>(
    () => ({ status, walletAddress, profile, isSigningIn, error, signIn, signOut, refresh }),
    [status, walletAddress, profile, isSigningIn, error, signIn, signOut, refresh],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession must be used inside <SessionProvider>');
  return session;
}
