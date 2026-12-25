import { ApiError } from '@/lib/api/errors';
import type { HttpClient } from '@/lib/api/http-client';
import type { AuthChallenge, Session, SignedIn } from '@/lib/domain/session';

/** The backend's wallet sign-in routes. Screens depend on this, not on a transport. */
export interface AuthService {
  /** Asks for a challenge transaction for `address` (G...) to sign. */
  challenge(address: string): Promise<AuthChallenge>;
  /** Sends the signed challenge back; on success the backend sets the session cookie. */
  verify(signedTransaction: string): Promise<SignedIn>;
  /** Who the session cookie belongs to, or null when not signed in. */
  me(): Promise<Session | null>;
  /** Clears the session cookie. */
  logout(): Promise<void>;
}

/** AuthService over the backend API (`/v1/auth/*`). */
export class ApiAuthService implements AuthService {
  constructor(private readonly http: HttpClient) {}

  challenge(address: string): Promise<AuthChallenge> {
    return this.http.post<AuthChallenge>('auth/challenge', { address });
  }

  verify(signedTransaction: string): Promise<SignedIn> {
    return this.http.post<SignedIn>('auth/verify', { transaction: signedTransaction });
  }

  async me(): Promise<Session | null> {
    try {
      return await this.http.get<Session>('auth/me');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  }

  logout(): Promise<void> {
    return this.http.post<void>('auth/logout');
  }
}
