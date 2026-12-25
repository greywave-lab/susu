'use client';

import { useServices } from '@/components/providers/services-provider';
import { useAsync } from '@/hooks/use-async';

/**
 * Circle reads from the backend mirror. `refresh` is a refresh key (see
 * useAsync): bump it, e.g. with useLiveVersion, to reload in the background
 * without a loading state.
 */

/** Circles anyone can browse (invite-only circles aren't listed). */
export function useCircles(refresh: unknown = 0) {
  const { circles } = useServices();
  return useAsync(() => circles.listCircles(), [circles], refresh);
}

/** One circle with its members and cycles. `data` is null when it doesn't exist. */
export function useCircle(address: string, refresh: unknown = 0) {
  const { circles } = useServices();
  return useAsync(() => circles.getCircle(address), [circles, address], refresh);
}

/** An invite-only circle's active invites. Empty for open circles. */
export function useInvites(address: string, inviteOnly: boolean, refresh: unknown = 0) {
  const { circles } = useServices();
  return useAsync(
    () => (inviteOnly ? circles.listInvites(address) : Promise.resolve([])),
    [circles, address, inviteOnly],
    refresh,
  );
}

/** A wallet's circles and created circles. `data` is null when no wallet is given. */
export function useWalletOverview(address: string | null, refresh: unknown = 0) {
  const { members } = useServices();
  return useAsync(
    () => (address ? members.getWallet(address) : Promise.resolve(null)),
    [members, address],
    refresh,
  );
}
