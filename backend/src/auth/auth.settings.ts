import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Keypair } from '@stellar/stellar-sdk';
import type { Env } from '../config/env.schema.js';

/**
 * Auth configuration, read once from the validated environment. Everything
 * in the auth module depends on this instead of ConfigService, so tests can
 * provide their own values.
 */
@Injectable()
export class AuthSettings {
  /** Signs challenges. Wallets check its public key signed them. */
  readonly serverKeypair: Keypair;
  readonly networkPassphrase: string;
  readonly homeDomain: string;
  readonly webAuthDomain: string;
  readonly challengeTtlSeconds: number;
  readonly jwtSecret: string;
  readonly sessionTtlSeconds: number;
  readonly cookieSecure: boolean;

  constructor(config: ConfigService<Env, true>) {
    this.serverKeypair = Keypair.fromSecret(config.get('AUTH_SERVER_SECRET_KEY', { infer: true }));
    this.networkPassphrase = config.get('STELLAR_NETWORK_PASSPHRASE', { infer: true });
    this.homeDomain = config.get('AUTH_HOME_DOMAIN', { infer: true });
    this.webAuthDomain = config.get('AUTH_WEB_AUTH_DOMAIN', { infer: true });
    this.challengeTtlSeconds = config.get('AUTH_CHALLENGE_TTL_SECONDS', { infer: true });
    this.jwtSecret = config.get('JWT_SECRET', { infer: true });
    this.sessionTtlSeconds = config.get('JWT_TTL_SECONDS', { infer: true });
    this.cookieSecure = config.get('COOKIE_SECURE', { infer: true });
  }
}
