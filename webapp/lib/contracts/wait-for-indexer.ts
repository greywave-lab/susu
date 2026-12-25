/**
 * After a transaction lands, the backend only shows it once its indexer has
 * read the ledger (usually a few seconds). This polls `check` until it says
 * the change is visible, or gives up after `timeoutMs`.
 */
export interface WaitOptions {
  /** Default 2 s. */
  intervalMs?: number;
  /** Default 60 s. */
  timeoutMs?: number;
  /** Stops waiting early (e.g. the screen closed). */
  signal?: AbortSignal;
}

/** Resolves true once `check` returns true, false on timeout or abort. Errors count as "not yet". */
export async function waitUntil(
  check: () => Promise<boolean>,
  { intervalMs = 2_000, timeoutMs = 60_000, signal }: WaitOptions = {},
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if (signal?.aborted) return false;
    if (await check().catch(() => false)) return true;
    if (Date.now() + intervalMs > deadline) return false;
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, intervalMs);
      signal?.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true },
      );
    });
  }
}

/** Waits until the backend has stored an event from transaction `hash` (every Susu call emits one). */
export function waitForTransaction(
  listEvents: () => Promise<{ txHash: string }[]>,
  hash: string,
  options?: WaitOptions,
): Promise<boolean> {
  return waitUntil(
    async () => (await listEvents()).some((event) => event.txHash === hash),
    options,
  );
}
