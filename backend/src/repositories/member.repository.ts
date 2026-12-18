import type { Member } from '../domain/member.js';

/** Storage for circle memberships. */
export abstract class MemberRepository {
  /** In rotation order. */
  abstract listByCircle(circleAddress: string): Promise<Member[]>;

  /** Every circle membership the wallet holds. */
  abstract listByWallet(walletAddress: string): Promise<Member[]>;

  /** Creates or replaces the membership. Creates the member's user if needed. */
  abstract upsert(member: Member): Promise<void>;

  /** Removes a membership, e.g. when a member leaves before the start. */
  abstract remove(circleAddress: string, walletAddress: string): Promise<void>;
}
