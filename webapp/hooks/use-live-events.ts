'use client';

import { useEffect, useState } from 'react';
import { useServices } from '@/components/providers/services-provider';
import type { LiveEvent } from '@/lib/api/live-events';

/** Several events in a row (one transaction emits a few) cause one refresh. */
const DEBOUNCE_MS = 400;

/**
 * A number that goes up whenever the backend reports a change to the given
 * circles (all circles when omitted), over the live event stream or, when it
 * is down, on each poll. Pass it as a hook's refresh key to reload in the
 * background.
 */
export function useLiveVersion(
  circles?: string[],
  { enabled = true, onEvent }: { enabled?: boolean; onEvent?: (event: LiveEvent) => void } = {},
): number {
  const { live } = useServices();
  const [version, setVersion] = useState(0);
  const key = circles ? [...circles].sort().join(',') : '*';

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const bump = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setVersion((v) => v + 1), DEBOUNCE_MS);
    };
    const stop = live.subscribe({
      circles: key === '*' ? undefined : key.split(',').filter(Boolean),
      onEvent: (event) => {
        onEvent?.(event);
        bump();
      },
      onPoll: bump,
    });
    return () => {
      clearTimeout(timer);
      stop();
    };
    // `onEvent` is a notification only; re-subscribing for it would drop the stream.
  }, [live, key, enabled]);

  return version;
}
