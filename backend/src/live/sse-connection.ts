import { circleOf, type LiveEvent, LiveEventBus } from './live-event-bus.js';

/** How often an idle stream sends a comment, so proxies don't drop it. */
export const HEARTBEAT_INTERVAL_MS = 25_000;

/** How long browsers wait before reconnecting a dropped stream (EventSource `retry`). */
export const RECONNECT_DELAY_MS = 5_000;

/** Where a stream writes: the HTTP response, or a fake in tests. */
export interface SseSink {
  write(chunk: string): unknown;
  end(): unknown;
}

/**
 * One live event as a server-sent event. Chain events carry an `id`
 * (`<ledger>-<txHash>-<eventIndex>`), unique per event.
 */
export function formatSse(event: LiveEvent): string {
  if (event.type === 'chain_event') {
    const { ledger, txHash, eventIndex } = event.event;
    return (
      `id: ${ledger}-${txHash}-${eventIndex}\n` +
      `event: chain_event\n` +
      `data: ${JSON.stringify(event.event)}\n\n`
    );
  }
  return `event: circle_updated\ndata: ${JSON.stringify({ address: event.circleAddress })}\n\n`;
}

/**
 * One client's live stream: forwards bus events (only those of the given
 * circles, when any are given) and sends a heartbeat comment while idle.
 */
export class SseConnection {
  private unsubscribe: (() => void) | null = null;
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private closed = false;

  constructor(
    private readonly sink: SseSink,
    private readonly bus: LiveEventBus,
    private readonly circles: ReadonlySet<string> = new Set(),
    private readonly heartbeatMs: number = HEARTBEAT_INTERVAL_MS,
  ) {}

  open(): void {
    this.sink.write(`retry: ${RECONNECT_DELAY_MS}\n: connected\n\n`);
    this.unsubscribe = this.bus.subscribe((event) => {
      if (this.wants(event)) this.sink.write(formatSse(event));
    });
    this.heartbeat = setInterval(() => this.sink.write(': ping\n\n'), this.heartbeatMs);
  }

  /** Stops the stream. Safe to call more than once. */
  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.unsubscribe?.();
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.sink.end();
  }

  private wants(event: LiveEvent): boolean {
    if (this.circles.size === 0) return true;
    const circle = circleOf(event);
    return circle !== null && this.circles.has(circle);
  }
}
