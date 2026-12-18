import type { ActivityEntry } from '@/lib/domain/types';

/** Reads the on-chain activity feed, newest first. */
export interface ActivityService {
  /** Activity across every circle the signed-in member belongs to. */
  listMyActivity(): Promise<ActivityEntry[]>;
  /** Activity in one circle. */
  listCircleActivity(circleId: string): Promise<ActivityEntry[]>;
}
