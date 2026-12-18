'use client';

import { useServices } from '@/components/providers/services-provider';
import { useAsync } from '@/hooks/use-async';

/** Activity across the signed-in member's circles. */
export function useMyActivity() {
  const { activity } = useServices();
  return useAsync(() => activity.listMyActivity(), [activity]);
}

/** Activity in one circle. */
export function useCircleActivity(circleId: string) {
  const { activity } = useServices();
  return useAsync(() => activity.listCircleActivity(circleId), [activity, circleId]);
}
