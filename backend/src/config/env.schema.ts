import { Networks, StrKey } from '@stellar/stellar-sdk';
import { z } from 'zod';

const postgresUrl = z.url({
  protocol: /^postgres(ql)?$/,
  error: 'must be a postgres:// or postgresql:// connection URL',
});

/** "true"/"false"/"1"/"0" etc. from the environment, as a boolean. */
const envBoolean = z.stringbool();

/**
 * Every environment variable the backend reads, validated at startup.
 * The app refuses to start, naming each bad variable, if this fails.
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  /** 4000, so the backend doesn't clash with the Next.js webapp on 3000. */
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  /**
   * Runtime connection. On Supabase, the pooled connection string
   * (pgbouncer, port 6543). Locally, any Postgres URL.
   */
  DATABASE_URL: postgresUrl,
  /**
   * Direct connection (port 5432 on Supabase), used only by the Prisma CLI
   * for migrations. Optional at runtime, but checked when set.
   */
  DIRECT_URL: postgresUrl.optional(),

  // ----- Wallet sign-in (SEP-10 style challenge) -----

  /**
   * Secret seed (S...) of the keypair that signs sign-in challenges. Wallets
   * check the challenge was signed by this key's public key. It holds no
   * funds and needs no on-chain account.
   */
  AUTH_SERVER_SECRET_KEY: z
    .string()
    .refine(
      (value) => StrKey.isValidEd25519SecretSeed(value),
      'must be a Stellar secret seed (S...)',
    ),
  /** Network the challenge is built for. Defaults to testnet. */
  STELLAR_NETWORK_PASSPHRASE: z.string().min(1).default(Networks.TESTNET),
  /** Domain named in the challenge (`<home domain> auth`), e.g. susu.app. */
  AUTH_HOME_DOMAIN: z.string().min(1).default('localhost'),
  /** Domain of the service issuing challenges. Usually the backend's host. */
  AUTH_WEB_AUTH_DOMAIN: z.string().min(1).default('localhost'),
  /** How long a challenge can be signed and submitted, in seconds. */
  AUTH_CHALLENGE_TTL_SECONDS: z.coerce.number().int().min(30).max(900).default(300),

  // ----- Session -----

  /** Signs session JWTs. At least 32 characters; generate with `openssl rand -base64 48`. */
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
  /** Session length in seconds. Defaults to 1 hour, at most 7 days. */
  JWT_TTL_SECONDS: z.coerce
    .number()
    .int()
    .min(60)
    .max(7 * 24 * 60 * 60)
    .default(3600),
  /**
   * Marks the session cookie Secure (HTTPS only). Keep it on everywhere except
   * local development over plain http.
   */
  COOKIE_SECURE: envBoolean.default(true),

  // ----- HTTP -----

  /**
   * Browser origins allowed to call the API directly with credentials,
   * comma-separated. Leave empty when the webapp proxies through its own
   * /api routes (the default), which needs no CORS.
   */
  CORS_ORIGINS: z
    .string()
    .optional()
    .transform((value) =>
      (value ?? '')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  /**
   * Number of proxies in front of the app (e.g. 1 on Render, 2 with the
   * webapp's proxy on top), so rate limits use the real client IP from
   * X-Forwarded-For. 0 trusts no proxy.
   */
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  /** Serves the Swagger UI at /docs and the OpenAPI JSON at /docs/json. */
  API_DOCS_ENABLED: envBoolean.default(true),
});

export type Env = z.infer<typeof envSchema>;
