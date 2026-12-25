import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ServicesProvider } from '@/components/providers/services-provider';
import { useCircle, useCircles, useInvites, useWalletOverview } from '@/hooks/use-circles';
import { buildSampleData, SAMPLE_CIRCLES } from '@/lib/sample-data';
import type { Services } from '@/services';
import type { CirclesService } from '@/services/circles/circles-service';
import { fakeServices } from '@/test/fixtures/circles';

const data = buildSampleData();

function wrapperWith(overrides: Partial<Services>) {
  const services = fakeServices(overrides);
  return ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>{children}</ServicesProvider>
  );
}

const circlesService = (overrides: Partial<CirclesService>): CirclesService => ({
  listCircles: vi.fn().mockResolvedValue([]),
  getCircle: vi.fn().mockResolvedValue(null),
  listInvites: vi.fn().mockResolvedValue([]),
  ...overrides,
});

describe('useCircles', () => {
  it('starts loading, then returns the circles', async () => {
    const circles = circlesService({ listCircles: vi.fn().mockResolvedValue(data.groups) });
    const { result } = renderHook(() => useCircles(), { wrapper: wrapperWith({ circles }) });

    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.data).toHaveLength(4);
  });

  it('reports errors from the service', async () => {
    const circles = circlesService({
      listCircles: vi.fn().mockRejectedValue(new Error('offline')),
    });
    const { result } = renderHook(() => useCircles(), { wrapper: wrapperWith({ circles }) });

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error?.message).toBe('offline');
  });
});

describe('useCircle', () => {
  it('reloads when the address changes, and in the background on refresh', async () => {
    const getCircle = vi.fn(
      async (address: string) => data.groups.find((g) => g.address === address) ?? null,
    );
    const circles = circlesService({ getCircle });
    const { result, rerender } = renderHook(({ address, version }) => useCircle(address, version), {
      wrapper: wrapperWith({ circles }),
      initialProps: { address: SAMPLE_CIRCLES.active as string, version: 0 },
    });

    await waitFor(() => expect(result.current.data?.address).toBe(SAMPLE_CIRCLES.active));
    rerender({ address: SAMPLE_CIRCLES.open, version: 0 });
    await waitFor(() => expect(result.current.data?.address).toBe(SAMPLE_CIRCLES.open));
    rerender({ address: SAMPLE_CIRCLES.open, version: 1 });
    // A refresh keeps the circle on screen while it reloads.
    expect(result.current.status).toBe('success');
    await waitFor(() => expect(getCircle).toHaveBeenCalledTimes(3));
  });
});

describe('useInvites', () => {
  it('only asks the backend for invite-only circles', async () => {
    const listInvites = vi.fn().mockResolvedValue([{ walletAddress: 'G1', invitedAt: 'x' }]);
    const circles = circlesService({ listInvites });
    const { result } = renderHook(() => useInvites('C1', false), {
      wrapper: wrapperWith({ circles }),
    });

    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.data).toEqual([]);
    expect(listInvites).not.toHaveBeenCalled();
  });
});

describe('useWalletOverview', () => {
  it('returns null without an address', async () => {
    const { result } = renderHook(() => useWalletOverview(null), { wrapper: wrapperWith({}) });
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.data).toBeNull();
  });
});
