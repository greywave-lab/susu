import { Networks, StrKey } from '@stellar/stellar-sdk';
import { z } from 'zod';

const postgresUrl = z.url({
  protocol: /^postgres(ql)?$/,
  error: 'must be a postgres:// or postgresql:// connection URL',
});

/** A requests-per-window limit from the environment. */
const rateLimit = z.coerce.number().int().min(1).max(100_000);

/** An optional value where an empty string (e.g. `KEY=` in .env) means unset. */
const optionalString = z
  .string()
  .optional()
  .transform((value) => value?.trim() || undefined);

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

  // ----- Rate limits (requests per client IP) -----

  /** Short burst cap on every API route, per second. */
  RATE_LIMIT_BURST_PER_SECOND: rateLimit.default(20),
  /** Cap on every API route, per minute. */
  RATE_LIMIT_PER_MINUTE: rateLimit.default(120),
  /** List and activity reads (GET /v1/groups, /activity, /invites), per minute. */
  RATE_LIMIT_READS_PER_MINUTE: rateLimit.default(60),
  /** POST /v1/auth/challenge, per minute. Each one writes a row. */
  RATE_LIMIT_CHALLENGE_PER_MINUTE: rateLimit.default(10),
  /** POST /v1/auth/verify, per minute. Each one checks signatures. */
  RATE_LIMIT_VERIFY_PER_MINUTE: rateLimit.default(5),
  /** New live-update connections (GET /v1/events/stream), per minute. */
  RATE_LIMIT_STREAM_PER_MINUTE: rateLimit.default(10),
  /** Profile and avatar changes (PATCH /v1/me/profile, POST/DELETE /v1/me/avatar), per minute. */
  RATE_LIMIT_WRITES_PER_MINUTE: rateLimit.default(30),
  /** Signed avatar upload URLs (POST /v1/me/avatar/upload-url), per minute. */
  RATE_LIMIT_UPLOADS_PER_MINUTE: rateLimit.default(5),

  // ----- Supabase Storage (avatars) -----
  // All optional: without SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY the
  // avatar routes answer 503 and profiles have no avatar URL.

  /** The Supabase project URL, e.g. https://abcd.supabase.co. */
  SUPABASE_URL: optionalString.pipe(z.url().optional()),
  /** Service-role key. Server only: it bypasses Storage policies. */
  SUPABASE_SERVICE_ROLE_KEY: optionalString,
  /** Public bucket that holds avatars. */
  SUPABASE_STORAGE_BUCKET: z.string().trim().min(1).default('avatars'),

  // ----- Indexer -----

  /** Turns on the chain indexer. Off by default so tests and local runs stay quiet. */
  INDEXER_ENABLED: envBoolean.default(false),
  /** Soroban RPC the indexer reads from. Defaults to the public testnet RPC. */
  STELLAR_RPC_URL: z.url().default('https://soroban-testnet.stellar.org'),
  /** The susu-factory contract to follow (C...). The indexer idles without it. */
  FACTORY_CONTRACT_ID: z
    .string()
    .optional()
    .transform((value) => value?.trim() || undefined)
    .refine(
      (value) => value === undefined || StrKey.isValidContract(value),
      'must be a Stellar contract address (C...)',
    ),
  /**
   * First ledger to read on a fresh database, e.g. the factory's deploy
   * ledger. Defaults to about a day back, within the RPC's retention.
   */
  INDEXER_START_LEDGER: z.coerce.number().int().positive().optional(),
  /** How often to poll for new events, in ms. */
  INDEXER_POLL_INTERVAL_MS: z.coerce.number().int().min(1000).default(10_000),
  /** Events per RPC page (getEvents limit). */
  INDEXER_BATCH_SIZE: z.coerce.number().int().min(1).max(10_000).default(200),
  /** How often the check job re-reads unfinished circles from the chain, in ms. */
  RECONCILE_INTERVAL_MS: z.coerce.number().int().min(10_000).default(300_000),
});

export type Env = z.infer<typeof envSchema>;
