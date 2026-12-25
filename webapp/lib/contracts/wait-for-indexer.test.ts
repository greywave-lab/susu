import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitForTransaction, waitUntil } from '@/lib/contracts/wait-for-indexer';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('waitUntil', () => {
  it('polls until the check passes, treating errors as not yet', async () => {
    const check = vi
      .fn()
      .mockResolvedValueOnce(false)
      .mockRejectedValueOnce(new Error('503'))
      .mockResolvedValueOnce(true);
    const done = waitUntil(check, { intervalMs: 1_000 });
    await vi.advanceTimersByTimeAsync(2_000);
    await expect(done).resolves.toBe(true);
    expect(check).toHaveBeenCalledTimes(3);
  });

  it('gives up after the timeout', async () => {
    const check = vi.fn().mockResolvedValue(false);
    const done = waitUntil(check, { intervalMs: 1_000, timeoutMs: 3_000 });
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(done).resolves.toBe(false);
    expect(check.mock.calls.length).toBeLessThanOrEqual(4);
  });

  it('stops when aborted', async () => {
    const controller = new AbortController();
    const check = vi.fn().mockResolvedValue(false);
    const done = waitUntil(check, { intervalMs: 1_000, signal: controller.signal });
    await vi.advanceTimersByTimeAsync(1_500);
    controller.abort();
    await vi.advanceTimersByTimeAsync(0);
    await expect(done).resolves.toBe(false);
  });
});

describe('waitForTransaction', () => {
  it('waits for an event from the transaction', async () => {
    const listEvents = vi
      .fn()
      .mockResolvedValueOnce([{ txHash: 'other' }])
      .mockResolvedValueOnce([{ txHash: 'other' }, { txHash: 'mine' }]);
    const done = waitForTransaction(listEvents, 'mine', { intervalMs: 1_000 });
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(done).resolves.toBe(true);
  });
});
