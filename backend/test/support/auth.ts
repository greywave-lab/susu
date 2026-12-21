import type { ConfigService } from '@nestjs/config';
import { Keypair, Networks, type Transaction, TransactionBuilder } from '@stellar/stellar-sdk';
import { AuthSettings } from '../../src/auth/auth.settings.js';
import { type Env, envSchema } from '../../src/config/env.schema.js';

// Helpers for wallet sign-in tests.

/** A fixed server signing key for tests. */
export const testServerKeypair = Keypair.random();

/** A complete, valid environment as strings, the way process.env holds it. */
export function testEnv(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
    AUTH_SERVER_SECRET_KEY: testServerKeypair.secret(),
    STELLAR_NETWORK_PASSPHRASE: Networks.TESTNET,
    AUTH_HOME_DOMAIN: 'susu.test',
    AUTH_WEB_AUTH_DOMAIN: 'api.susu.test',
    JWT_SECRET: 'test-secret-that-is-at-least-32-characters-long',
    JWT_TTL_SECONDS: '3600',
    COOKIE_SECURE: 'true',
    ...overrides,
  };
}

/** AuthSettings built from `testEnv`, without Nest. */
export function testAuthSettings(overrides: Record<string, string> = {}): AuthSettings {
  const env: Env = envSchema.parse(testEnv(overrides));
  const config = { get: (key: keyof Env) => env[key] } as unknown as ConfigService<Env, true>;
  return new AuthSettings(config);
}

/** What a wallet does: sign the challenge transaction with its key. */
export function signChallenge(
  transaction: string,
  signer: Keypair,
  networkPassphrase: string = Networks.TESTNET,
): string {
  const tx = TransactionBuilder.fromXDR(transaction, networkPassphrase) as Transaction;
  tx.sign(signer);
  return tx.toXDR();
}
