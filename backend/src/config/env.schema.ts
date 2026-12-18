import { z } from 'zod';

const postgresUrl = z.url({
  protocol: /^postgres(ql)?$/,
  error: 'must be a postgres:// or postgresql:// connection URL',
});

/**
 * Every environment variable the backend reads, validated at startup.
 * The app refuses to start, naming each bad variable, if this fails.
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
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
});

export type Env = z.infer<typeof envSchema>;
