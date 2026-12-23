'use client';

import { useServices } from '@/components/providers/services-provider';
import { useAsync } from '@/hooks/use-async';

/** Circles anyone can browse (invite-only circles aren't listed). */
export function useCircles() {
  const { circles } = useServices();
  return useAsync(() => circles.listCircles(), [circles]);
}

/** One circle with its members and cycles. `data` is null when it doesn't exist. Bump `version` to reload. */
export function useCircle(address: string, version = 0) {
  const { circles } = useServices();
  return useAsync(() => circles.getCircle(address), [circles, address, version]);
}

/** An invite-only circle's active invites. Empty for open circles. */
export function useInvites(address: string, inviteOnly: boolean, version = 0) {
  const { circles } = useServices();
  return useAsync(
    () => (inviteOnly ? circles.listInvites(address) : Promise.resolve([])),
    [circles, address, inviteOnly, version],
  );
}

/** A wallet's circles and created circles. `data` is null when no wallet is given. */
export function useWalletOverview(address: string | null) {
  const { members } = useServices();
  return useAsync(
    () => (address ? members.getWallet(address) : Promise.resolve(null)),
    [members, address],
  );
}
