'use client';

import { useEffect, useState, type DependencyList } from 'react';

export type AsyncState<T> =
  | { status: 'loading'; data: undefined; error: undefined }
  | { status: 'success'; data: T; error: undefined }
  | { status: 'error'; data: undefined; error: Error };

/**
 * Runs `load` when `deps` change and tracks its result. Results from a
 * superseded or unmounted run are ignored.
 */
export function useAsync<T>(load: () => Promise<T>, deps: DependencyList): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T>>({
    status: 'loading',
    data: undefined,
    error: undefined,
  });

  useEffect(() => {
    let active = true;
    setState({ status: 'loading', data: undefined, error: undefined });
    load().then(
      (data) => active && setState({ status: 'success', data, error: undefined }),
      (error: unknown) =>
        active &&
        setState({
          status: 'error',
          data: undefined,
          error: error instanceof Error ? error : new Error(String(error)),
        }),
    );
    return () => {
      active = false;
    };
    // `load` is recreated every render; `deps` decide when to reload.
  }, deps);

  return state;
}
