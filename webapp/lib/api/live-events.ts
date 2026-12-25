import { API_VERSION, getApiBaseUrl } from '@/lib/api/config';
import type { ChainEvent } from '@/lib/domain/types';

/**
 * Live updates from the backend: `GET /v1/events/stream`, a server-sent event
 * stream that carries each contract event once the indexer has stored it
 * (`chain_event`) and each repair the reconciler made (`circle_updated`).
 *
 * Screens treat any message as "refetch". When the stream isn't available
 * (an older backend, a proxy that buffers, a dropped connection the browser
 * gave up on), this falls back to calling `onPoll` on an interval and tries
 * the stream again later.
 */

export type LiveEvent =
  { type: 'chain_event'; event: ChainEvent } | { type: 'circle_updated'; address: string };

/** The part of the browser's EventSource this uses. */
export interface EventSourceLike {
  readonly readyState: number;
  onopen: ((event: Event) => void) | null;
  onerror: ((event: Event) => void) | null;
  addEventListener(type: string, listener: (event: MessageEvent<string>) => void): void;
  close(): void;
}

export type EventSourceFactory = (url: string) => EventSourceLike;

export interface LiveEventsOptions {
  /** Only events about these circles. Omit for every circle. */
  circles?: string[];
  onEvent: (event: LiveEvent) => void;
  /** Called on every poll while the stream is down, and once when it reconnects. */
  onPoll: () => void;
  /** Default 15 s. */
  pollIntervalMs?: number;
  /** How long to poll before trying the stream again. Default 60 s. */
  retryStreamMs?: number;
  baseUrl?: string;
  /** Injected for tests. Defaults to the browser's EventSource; null (or none available) polls only. */
  createEventSource?: EventSourceFactory | null;
}

/** Most circles the backend filters a stream by. */
export const MAX_STREAM_CIRCLES = 20;

export function liveEventsUrl(baseUrl: string, circles?: string[]): string {
  const root = `${baseUrl.replace(/\/+$/, '')}/${API_VERSION}/events/stream`;
  const query = new URLSearchParams();
  for (const circle of circles ?? []) query.append('circle', circle);
  const qs = query.toString();
  return qs ? `${root}?${qs}` : root;
}

function defaultFactory(): EventSourceFactory | null {
  if (typeof window === 'undefined' || typeof window.EventSource === 'undefined') return null;
  return (url) => new window.EventSource(url);
}

/** Subscribes to live events. Returns a function that stops everything. */
export function subscribeToLiveEvents({
  circles,
  onEvent,
  onPoll,
  pollIntervalMs = 15_000,
  retryStreamMs = 60_000,
  baseUrl = getApiBaseUrl(),
  createEventSource = defaultFactory(),
}: LiveEventsOptions): () => void {
  // Too many circles to filter by: listen to everything instead.
  const filter = circles && circles.length <= MAX_STREAM_CIRCLES ? circles : undefined;
  const url = liveEventsUrl(baseUrl, filter);
  let source: EventSourceLike | null = null;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  let connectedBefore = false;

  const stopPolling = () => {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = null;
  };
  const startPolling = () => {
    if (!pollTimer) pollTimer = setInterval(onPoll, pollIntervalMs);
  };

  const parse = (data: string): unknown => {
    try {
      return JSON.parse(data);
    } catch {
      return undefined;
    }
  };

  const open = () => {
    if (stopped) return;
    if (!createEventSource) {
      startPolling();
      return;
    }
    source = createEventSource(url);
    source.onopen = () => {
      stopPolling();
      // Anything that happened while disconnected: catch up once.
      if (connectedBefore) onPoll();
      connectedBefore = true;
    };
    source.onerror = () => {
      // Poll until the stream is back. The browser reconnects by itself while
      // the state is CONNECTING; once CLOSED (e.g. the response wasn't an
      // event stream) it has given up, so try again later.
      startPolling();
      if (source?.readyState !== 2) return;
      source.close();
      source = null;
      retryTimer = setTimeout(open, retryStreamMs);
    };
    source.addEventListener('chain_event', (message) => {
      const event = parse(message.data);
      if (event && typeof event === 'object') {
        onEvent({ type: 'chain_event', event: event as ChainEvent });
      }
    });
    source.addEventListener('circle_updated', (message) => {
      const data = parse(message.data) as { address?: unknown } | undefined;
      if (data && typeof data === 'object' && typeof data.address === 'string') {
        onEvent({ type: 'circle_updated', address: data.address });
      }
    });
  };

  open();

  return () => {
    stopped = true;
    stopPolling();
    if (retryTimer) clearTimeout(retryTimer);
    source?.close();
    source = null;
  };
}

/** The subscribe function, as services expose it (tests pass a no-op or a fake). */
export type SubscribeToLiveEvents = (options: LiveEventsOptions) => () => void;
