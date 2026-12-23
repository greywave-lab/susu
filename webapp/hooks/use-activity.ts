'use client';

import { useServices } from '@/components/providers/services-provider';
import { useAsync } from '@/hooks/use-async';

/** Events in one circle, newest first. Bump `version` to reload. */
export function useCircleActivity(circleAddress: string, version = 0) {
  const { activity } = useServices();
  return useAsync(
    () => activity.listCircleActivity(circleAddress),
    [activity, circleAddress, version],
  );
}

/** Events across several circles, newest first. */
export function useActivityFor(circleAddresses: string[] | undefined) {
  const { activity } = useServices();
  const key = (circleAddresses ?? []).join(',');
  return useAsync(
    () => (circleAddresses ? activity.listActivityFor(circleAddresses) : Promise.resolve([])),
    [activity, key],
  );
}
