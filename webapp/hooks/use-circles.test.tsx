import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ServicesProvider } from '@/components/providers/services-provider';
import { useCircle, useMyCircles } from '@/hooks/use-circles';
import { sampleCircles } from '@/lib/sample-data';
import { createServices } from '@/services';
import type { CirclesService } from '@/services/circles/circles-service';

function wrapperWith(circles: CirclesService) {
  const services = { ...createServices({ dataSource: 'mock' }), circles };
  return ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>{children}</ServicesProvider>
  );
}

describe('useMyCircles', () => {
  it('starts loading, then returns the service’s circles', async () => {
    const circles: CirclesService = {
      listMyCircles: vi.fn().mockResolvedValue(sampleCircles),
      getCircle: vi.fn(),
    };
    const { result } = renderHook(() => useMyCircles(), { wrapper: wrapperWith(circles) });

    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.data).toEqual(sampleCircles);
  });

  it('reports errors from the service', async () => {
    const circles: CirclesService = {
      listMyCircles: vi.fn().mockRejectedValue(new Error('offline')),
      getCircle: vi.fn(),
    };
    const { result } = renderHook(() => useMyCircles(), { wrapper: wrapperWith(circles) });

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error?.message).toBe('offline');
  });
});

describe('useCircle', () => {
  it('loads the circle for the given id and reloads when it changes', async () => {
    const getCircle = vi.fn(async (id: string) => sampleCircles.find((c) => c.id === id) ?? null);
    const circles: CirclesService = { listMyCircles: vi.fn(), getCircle };
    const { result, rerender } = renderHook(({ id }) => useCircle(id), {
      wrapper: wrapperWith(circles),
      initialProps: { id: 'circle-01' },
    });

    await waitFor(() => expect(result.current.data?.id).toBe('circle-01'));
    rerender({ id: 'circle-03' });
    await waitFor(() => expect(result.current.data?.id).toBe('circle-03'));
    expect(getCircle).toHaveBeenCalledWith('circle-03');
  });
});
