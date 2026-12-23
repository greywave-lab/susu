'use client';

import { useServices } from '@/components/providers/services-provider';
import { useWallet } from '@/components/providers/wallet-provider';
import { DEMO_WALLET } from '@/lib/sample-data';

export interface ViewerAddress {
  /** The wallet the screens act for, or null when none is connected. */
  address: string | null;
  /** True when no wallet is connected and the sample data's "you" stands in. */
  isDemo: boolean;
}

/**
 * The connected wallet. With sample data and no wallet connected, the sample
 * data's own "you" stands in, so the demo screens have someone to show.
 */
export function useViewerAddress(): ViewerAddress {
  const { address } = useWallet();
  const { dataSource } = useServices();
  if (address) return { address, isDemo: false };
  if (dataSource === 'mock') return { address: DEMO_WALLET, isDemo: true };
  return { address: null, isDemo: false };
}
