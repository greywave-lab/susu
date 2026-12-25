'use client';

import { useCallback, useEffect, useState } from 'react';
import { useServices } from '@/components/providers/services-provider';
import { useAsync } from '@/hooks/use-async';
import type { ChainEvent } from '@/lib/domain/types';

/** Events in one circle, newest first. Bump `version` to reload. */
export function useCircleActivity(circleAddress: string, version = 0) {
  const { activity } = useServices();
  return useAsync(
    () => activity.listCircleActivity(circleAddress),
    [activity, circleAddress, version],
  );
}

/** Events loaded per page of the wallet-wide timeline. */
export const WALLET_ACTIVITY_PAGE = 50;

export interface WalletActivityState {
  status: 'idle' | 'loading' | 'success' | 'error';
  events: ChainEvent[];
  /** A full page came back, so older events may exist. */
  hasMore: boolean;
  /** True while an older page is loading. */
  loadingMore: boolean;
  /** Set when loading an older page failed; the events already shown stay. */
  loadMoreError: string | null;
  loadMore: () => void;
}

/**
 * The wallet's timeline across every circle it's in or created, newest
 * first, a page at a time. `loadMore` fetches events before the oldest
 * ledger shown. Bump `version` to reload from the top.
 */
export function useWalletActivity(walletAddress: string | null, version = 0): WalletActivityState {
  const { activity } = useServices();
  const [state, setState] = useState<Omit<WalletActivityState, 'loadMore'>>({
    status: 'idle',
    events: [],
    hasMore: false,
    loadingMore: false,
    loadMoreError: null,
  });

  useEffect(() => {
    if (!walletAddress) {
      setState({
        status: 'idle',
        events: [],
        hasMore: false,
        loadingMore: false,
        loadMoreError: null,
      });
      return;
    }
    let active = true;
    setState({
      status: 'loading',
      events: [],
      hasMore: false,
      loadingMore: false,
      loadMoreError: null,
    });
    activity.listWalletActivity(walletAddress, { limit: WALLET_ACTIVITY_PAGE }).then(
      (events) =>
        active &&
        setState({
          status: 'success',
          events,
          hasMore: events.length === WALLET_ACTIVITY_PAGE,
          loadingMore: false,
          loadMoreError: null,
        }),
      () =>
        active &&
        setState({
          status: 'error',
          events: [],
          hasMore: false,
          loadingMore: false,
          loadMoreError: null,
        }),
    );
    return () => {
      active = false;
    };
  }, [activity, walletAddress, version]);

  const oldest = state.events.at(-1)?.ledger;
  const loadMore = useCallback(() => {
    if (!walletAddress || oldest === undefined) return;
    setState((s) => ({ ...s, loadingMore: true, loadMoreError: null }));
    activity
      .listWalletActivity(walletAddress, { limit: WALLET_ACTIVITY_PAGE, before: oldest })
      .then(
        (older) =>
          setState((s) => {
            const seen = new Set(s.events.map(eventKey));
            return {
              ...s,
              events: [...s.events, ...older.filter((e) => !seen.has(eventKey(e)))],
              hasMore: older.length === WALLET_ACTIVITY_PAGE,
              loadingMore: false,
            };
          }),
        () =>
          setState((s) => ({
            ...s,
            loadingMore: false,
            loadMoreError: "We couldn't load older activity.",
          })),
      );
  }, [activity, walletAddress, oldest]);

  return { ...state, loadMore };
}

function eventKey(event: ChainEvent): string {
  return `${event.contractAddress}:${event.ledger}:${event.txHash}:${event.eventIndex}`;
}
