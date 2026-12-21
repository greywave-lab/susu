import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { StrKey } from '@stellar/stellar-sdk';
import { AuthSettings } from './auth.settings.js';
import type { SessionUser } from './session-user.js';

export interface Session {
  token: string;
  expiresAt: Date;
}

interface SessionClaims {
  /** The wallet address. */
  sub: string;
}

/** Issues and checks the short-lived JWT carried by the session cookie. */
@Injectable()
export class SessionService {
  constructor(
    private readonly jwt: JwtService,
    private readonly settings: AuthSettings,
  ) {}

  async issue(walletAddress: string): Promise<Session> {
    const ttl = this.settings.sessionTtlSeconds;
    const claims: SessionClaims = { sub: walletAddress };
    const token = await this.jwt.signAsync(claims, {
      secret: this.settings.jwtSecret,
      expiresIn: ttl,
      algorithm: 'HS256',
    });
    return { token, expiresAt: new Date(Date.now() + ttl * 1000) };
  }

  /** The session's user, or null if the token is missing, invalid or expired. */
  async verify(token: string | undefined): Promise<SessionUser | null> {
    if (!token) return null;
    try {
      const claims = await this.jwt.verifyAsync<SessionClaims>(token, {
        secret: this.settings.jwtSecret,
        algorithms: ['HS256'],
      });
      return StrKey.isValidEd25519PublicKey(claims.sub) ? { walletAddress: claims.sub } : null;
    } catch {
      return null;
    }
  }
}
