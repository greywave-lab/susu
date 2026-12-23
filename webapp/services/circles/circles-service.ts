import type { Circle, GroupDetail, Invite } from '@/lib/domain/types';

/** Reads savings circles. Screens and hooks depend on this, not on a transport. */
export interface CirclesService {
  /** Circles anyone can browse, newest first. Invite-only circles aren't listed. */
  listCircles(): Promise<Circle[]>;
  /** One circle with its members and cycles, or null if it doesn't exist. */
  getCircle(address: string): Promise<GroupDetail | null>;
  /** The active invites of an invite-only circle. */
  listInvites(address: string): Promise<Invite[]>;
}
