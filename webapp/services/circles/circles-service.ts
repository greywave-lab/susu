import type { CircleSummary } from '@/lib/domain/types';

/** Reads savings circles. Screens and hooks depend on this, not on a transport. */
export interface CirclesService {
  /** Circles the signed-in member belongs to. */
  listMyCircles(): Promise<CircleSummary[]>;
  /** One circle, or null if it doesn't exist. */
  getCircle(id: string): Promise<CircleSummary | null>;
}
