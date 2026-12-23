import type { CircleInvite } from '../domain/circle-invite.js';

/** Invitations to invite-only circles. */
export abstract class InviteRepository {
  /** Invites not revoked, oldest first. */
  abstract listActive(circleAddress: string): Promise<CircleInvite[]>;
  /** Records an invitation, clearing any earlier revocation. */
  abstract invite(circleAddress: string, walletAddress: string, at: Date): Promise<void>;
  /** Marks an invitation revoked. Does nothing if there is none. */
  abstract revoke(circleAddress: string, walletAddress: string, at: Date): Promise<void>;
}
