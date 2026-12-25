'use client';

import { useEffect, useRef, useState, type DependencyList } from 'react';

export type AsyncState<T> =
  | { status: 'loading'; data: undefined; error: undefined }
  | { status: 'success'; data: T; error: undefined }
  | { status: 'error'; data: undefined; error: Error };

const LOADING = { status: 'loading', data: undefined, error: undefined } as const;

/**
 * Runs `load` when `deps` change and tracks its result. Results from a
 * superseded or unmounted run are ignored.
 *
 * Changing `refreshKey` reloads in the background instead: the current data
 * stays on screen (no loading state) and is replaced when the new result
 * arrives. A failed background reload keeps the data it had. Live updates
 * and post-transaction refreshes use this, so the page doesn't flash.
 */
export function useAsync<T>(
  load: () => Promise<T>,
  deps: DependencyList,
  refreshKey: unknown = 0,
): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T>>(LOADING);
  const latestRun = useRef(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  const mounted = useRef(false);

  const run = (background: boolean) => {
    const id = ++latestRun.current;
    if (!background) setState(LOADING);
    loadRef.current().then(
      (data) => {
        if (id === latestRun.current) setState({ status: 'success', data, error: undefined });
      },
      (error: unknown) => {
        if (id !== latestRun.current) return;
        const failure = error instanceof Error ? error : new Error(String(error));
        setState((current) =>
          background && current.status === 'success'
            ? current
            : { status: 'error', data: undefined, error: failure },
        );
      },
    );
  };

  useEffect(() => {
    run(false);
    return () => {
      // Ignore whatever is still in flight.
      latestRun.current += 1;
    };
    // `deps` decide when to reload; `run` reads the latest `load`.
  }, deps);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    run(true);
    // Only `refreshKey` triggers a background reload.
  }, [refreshKey]);

  return state;
}
