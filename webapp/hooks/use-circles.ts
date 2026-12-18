'use client';

import { useServices } from '@/components/providers/services-provider';
import { useAsync } from '@/hooks/use-async';

/** Circles the signed-in member belongs to. */
export function useMyCircles() {
  const { circles } = useServices();
  return useAsync(() => circles.listMyCircles(), [circles]);
}

/** One circle by id. `data` is null when it doesn't exist. */
export function useCircle(id: string) {
  const { circles } = useServices();
  return useAsync(() => circles.getCircle(id), [circles, id]);
}
