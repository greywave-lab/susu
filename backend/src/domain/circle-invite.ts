/** A wallet invited to an invite-only circle, mirroring the contract's invite list. */
export interface CircleInvite {
  circleAddress: string;
  /** Stellar account address (G...). */
  walletAddress: string;
  invitedAt: Date;
  /** Set when the initiator revoked the invite. */
  revokedAt: Date | null;
}
