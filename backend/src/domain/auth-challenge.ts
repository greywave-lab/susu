/** A sign-in challenge issued to a wallet. Each one can be used once. */
export interface AuthChallenge {
  /** The random nonce inside the challenge transaction. */
  nonce: string;
  /** Stellar account address (G...) the challenge was issued to. */
  walletAddress: string;
  expiresAt: Date;
}
