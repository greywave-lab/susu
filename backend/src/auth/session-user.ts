import type { Request } from 'express';

/** Who the request is signed in as, set by SessionGuard. */
export interface SessionUser {
  /** Stellar account address (G...). */
  walletAddress: string;
}

export interface AuthenticatedRequest extends Request {
  user?: SessionUser;
}
