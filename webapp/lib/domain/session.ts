/**
 * Wallet sign-in, as the backend's /auth routes describe it. The session
 * itself lives in the backend's httpOnly `susu_session` cookie; the webapp
 * never sees or stores the token, only who is signed in.
 */
import type { UserProfile } from '@/lib/domain/types';

/** `POST /auth/challenge`: a transaction for the wallet to sign. */
export interface AuthChallenge {
  /** The challenge transaction, base64 XDR. */
  transaction: string;
  /** The network the wallet must sign for. */
  networkPassphrase: string;
  /** The challenge can't be used after this. */
  expiresAt: string;
}

/** `POST /auth/verify`: signed in, and the cookie is set. */
export interface SignedIn {
  walletAddress: string;
  profile: UserProfile;
  /** When the session cookie expires. */
  expiresAt: string;
}

/** `GET /auth/me`: who the session cookie belongs to. */
export interface Session {
  walletAddress: string;
  profile: UserProfile | null;
}

export type SessionStatus = 'loading' | 'signed-out' | 'signed-in';
