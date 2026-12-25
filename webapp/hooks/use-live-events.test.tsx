import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ServicesProvider } from '@/components/providers/services-provider';
import { useLiveVersion } from '@/hooks/use-live-events';
import type { LiveEventsOptions } from '@/lib/api/live-events';
import { fakeServices } from '@/test/fixtures/circles';

let subscriptions: LiveEventsOptions[] = [];
const stop = vi.fn();
const subscribe = vi.fn((options: LiveEventsOptions) => {
  subscriptions.push(options);
  return stop;
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <ServicesProvider services={fakeServices({ live: { subscribe } })}>{children}</ServicesProvider>
);

beforeEach(() => {
  vi.useFakeTimers();
  subscriptions = [];
  subscribe.mockClear();
  stop.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useLiveVersion', () => {
  it('subscribes to the given circles and bumps once per burst of events', () => {
    const onEvent = vi.fn();
    const { result } = renderHook(() => useLiveVersion(['C2', 'C1'], { onEvent }), { wrapper });
    expect(subscriptions[0].circles).toEqual(['C1', 'C2']);
    expect(result.current).toBe(0);

    act(() => {
      subscriptions[0].onEvent({ type: 'circle_updated', address: 'C1' });
      subscriptions[0].onEvent({ type: 'circle_updated', address: 'C2' });
      vi.advanceTimersByTime(1_000);
    });
    expect(result.current).toBe(1);
    expect(onEvent).toHaveBeenCalledTimes(2);

    act(() => {
      subscriptions[0].onPoll();
      vi.advanceTimersByTime(1_000);
    });
    expect(result.current).toBe(2);
  });

  it('listens to every circle without a list, and not at all when disabled', () => {
    renderHook(() => useLiveVersion(), { wrapper });
    expect(subscriptions[0].circles).toBeUndefined();

    renderHook(() => useLiveVersion(['C1'], { enabled: false }), { wrapper });
    expect(subscribe).toHaveBeenCalledTimes(1);
  });

  it('unsubscribes on unmount', () => {
    const { unmount } = renderHook(() => useLiveVersion(['C1']), { wrapper });
    unmount();
    expect(stop).toHaveBeenCalled();
  });
});
