import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useAsync } from '@/hooks/use-async';

describe('useAsync', () => {
  it('shows loading again when the deps change', async () => {
    const load = vi.fn(async (n: number) => n * 10);
    const { result, rerender } = renderHook(({ n }) => useAsync(() => load(n), [n]), {
      initialProps: { n: 1 },
    });
    await waitFor(() => expect(result.current.data).toBe(10));

    rerender({ n: 2 });
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.data).toBe(20));
  });

  it('reloads in the background when the refresh key changes, keeping the data', async () => {
    let value = 'first';
    const { result, rerender } = renderHook(
      ({ refresh }) => useAsync(async () => value, [], refresh),
      { initialProps: { refresh: 0 } },
    );
    await waitFor(() => expect(result.current.data).toBe('first'));

    value = 'second';
    rerender({ refresh: 1 });
    expect(result.current).toMatchObject({ status: 'success', data: 'first' });
    await waitFor(() => expect(result.current.data).toBe('second'));
  });

  it('keeps the data when a background reload fails', async () => {
    const load = vi.fn().mockResolvedValueOnce('ok').mockRejectedValueOnce(new Error('offline'));
    const { result, rerender } = renderHook(({ refresh }) => useAsync(load, [], refresh), {
      initialProps: { refresh: 0 },
    });
    await waitFor(() => expect(result.current.data).toBe('ok'));

    await act(async () => rerender({ refresh: 1 }));
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    expect(result.current).toMatchObject({ status: 'success', data: 'ok' });
  });

  it('ignores a result that a newer run superseded', async () => {
    let resolveFirst: (value: string) => void = () => {};
    const load = vi
      .fn()
      .mockImplementationOnce(() => new Promise<string>((resolve) => (resolveFirst = resolve)))
      .mockResolvedValueOnce('newer');
    const { result, rerender } = renderHook(({ refresh }) => useAsync(load, [], refresh), {
      initialProps: { refresh: 0 },
    });
    rerender({ refresh: 1 });
    await waitFor(() => expect(result.current.data).toBe('newer'));

    await act(async () => resolveFirst('stale'));
    expect(result.current.data).toBe('newer');
  });
});
