import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  liveEventsUrl,
  MAX_STREAM_CIRCLES,
  subscribeToLiveEvents,
  type EventSourceFactory,
} from '@/lib/api/live-events';

/** A controllable stand-in for the browser's EventSource. */
class FakeEventSource {
  static instances: FakeEventSource[] = [];
  readyState = 0;
  onopen: ((event: Event) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  closed = false;
  private listeners = new Map<string, ((event: MessageEvent<string>) => void)[]>();

  constructor(readonly url: string) {
    FakeEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: (event: MessageEvent<string>) => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  close() {
    this.closed = true;
    this.readyState = 2;
  }

  open() {
    this.readyState = 1;
    this.onopen?.(new Event('open'));
  }

  fail(state: 0 | 2) {
    this.readyState = state;
    this.onerror?.(new Event('error'));
  }

  emit(type: string, data: string) {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(new MessageEvent(type, { data }));
    }
  }
}

const factory: EventSourceFactory = (url) => new FakeEventSource(url);
const latest = () => FakeEventSource.instances.at(-1)!;

beforeEach(() => {
  vi.useFakeTimers();
  FakeEventSource.instances = [];
});

afterEach(() => {
  vi.useRealTimers();
});

describe('liveEventsUrl', () => {
  it('adds one circle parameter per circle under the API version', () => {
    expect(liveEventsUrl('/api/', ['C1', 'C2'])).toBe('/api/v1/events/stream?circle=C1&circle=C2');
    expect(liveEventsUrl('/api')).toBe('/api/v1/events/stream');
  });
});

describe('subscribeToLiveEvents', () => {
  it('delivers chain events and circle updates', () => {
    const onEvent = vi.fn();
    subscribeToLiveEvents({
      circles: ['C1'],
      onEvent,
      onPoll: vi.fn(),
      baseUrl: '/api',
      createEventSource: factory,
    });
    expect(latest().url).toBe('/api/v1/events/stream?circle=C1');

    latest().open();
    latest().emit('chain_event', JSON.stringify({ name: 'member_joined', txHash: 'aa' }));
    latest().emit('circle_updated', JSON.stringify({ address: 'C1' }));
    latest().emit('chain_event', 'not json');

    expect(onEvent).toHaveBeenNthCalledWith(1, {
      type: 'chain_event',
      event: { name: 'member_joined', txHash: 'aa' },
    });
    expect(onEvent).toHaveBeenNthCalledWith(2, { type: 'circle_updated', address: 'C1' });
    expect(onEvent).toHaveBeenCalledTimes(2);
  });

  it('listens to every circle when there are too many to filter by', () => {
    const circles = Array.from({ length: MAX_STREAM_CIRCLES + 1 }, (_, i) => `C${i}`);
    subscribeToLiveEvents({
      circles,
      onEvent: vi.fn(),
      onPoll: vi.fn(),
      baseUrl: '/api',
      createEventSource: factory,
    });
    expect(latest().url).toBe('/api/v1/events/stream');
  });

  it('polls while the stream is down, retries it, and catches up on reconnect', () => {
    const onPoll = vi.fn();
    subscribeToLiveEvents({
      onEvent: vi.fn(),
      onPoll,
      pollIntervalMs: 1_000,
      retryStreamMs: 5_000,
      baseUrl: '/api',
      createEventSource: factory,
    });
    const first = latest();
    first.open();
    first.fail(2);
    expect(first.closed).toBe(true);

    vi.advanceTimersByTime(3_000);
    expect(onPoll).toHaveBeenCalledTimes(3);

    vi.advanceTimersByTime(2_000);
    const second = latest();
    expect(second).not.toBe(first);
    second.open();
    // One catch-up poll on reconnect, then polling stops.
    const calls = onPoll.mock.calls.length;
    vi.advanceTimersByTime(10_000);
    expect(onPoll).toHaveBeenCalledTimes(calls);
  });

  it('polls while the browser is reconnecting by itself', () => {
    const onPoll = vi.fn();
    subscribeToLiveEvents({
      onEvent: vi.fn(),
      onPoll,
      pollIntervalMs: 1_000,
      baseUrl: '/api',
      createEventSource: factory,
    });
    latest().fail(0);
    vi.advanceTimersByTime(2_000);
    expect(onPoll).toHaveBeenCalledTimes(2);
    expect(latest().closed).toBe(false);
  });

  it('falls back to polling without EventSource', () => {
    const onPoll = vi.fn();
    subscribeToLiveEvents({
      onEvent: vi.fn(),
      onPoll,
      pollIntervalMs: 1_000,
      baseUrl: '/api',
      createEventSource: null,
    });
    vi.advanceTimersByTime(3_000);
    expect(onPoll).toHaveBeenCalledTimes(3);
  });

  it('stops everything when unsubscribed', () => {
    const onPoll = vi.fn();
    const stop = subscribeToLiveEvents({
      onEvent: vi.fn(),
      onPoll,
      pollIntervalMs: 1_000,
      retryStreamMs: 1_000,
      baseUrl: '/api',
      createEventSource: factory,
    });
    latest().fail(2);
    stop();
    vi.advanceTimersByTime(10_000);
    expect(onPoll).not.toHaveBeenCalled();
    expect(FakeEventSource.instances).toHaveLength(1);
  });
});
