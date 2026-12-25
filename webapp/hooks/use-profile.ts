'use client';

import { useEffect, useState } from 'react';
import { useServices } from '@/components/providers/services-provider';
import { ApiError } from '@/lib/api/errors';
import type { WalletOverview } from '@/lib/domain/types';

export type MyProfileState =
  | { status: 'idle' }
  | { status: 'loading' }
  /** No session cookie (401): the wallet hasn't signed in. */
  | { status: 'signed-out' }
  /** Signed in, but as a different wallet from the one connected. */
  | { status: 'other-wallet'; signedInAs: string }
  | { status: 'ready'; overview: WalletOverview }
  | { status: 'error'; message: string };

/**
 * The signed-in wallet's own profile (`GET /me`), for editing. Null
 * `walletAddress` (no wallet connected) skips the call. Bump `version` to reload.
 */
export function useMyProfile(walletAddress: string | null, version = 0): MyProfileState {
  const { profile } = useServices();
  const [state, setState] = useState<MyProfileState>({ status: 'idle' });

  useEffect(() => {
    if (!walletAddress) {
      setState({ status: 'idle' });
      return;
    }
    let active = true;
    setState({ status: 'loading' });
    profile.getMe().then(
      (overview) => {
        if (!active) return;
        setState(
          overview.walletAddress === walletAddress
            ? { status: 'ready', overview }
            : { status: 'other-wallet', signedInAs: overview.walletAddress },
        );
      },
      (error: unknown) => {
        if (!active) return;
        setState(
          error instanceof ApiError && error.isUnauthorized
            ? { status: 'signed-out' }
            : { status: 'error', message: "We couldn't load your profile settings." },
        );
      },
    );
    return () => {
      active = false;
    };
  }, [profile, walletAddress, version]);

  return state;
}
