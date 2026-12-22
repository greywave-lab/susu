// Prisma CLI configuration (migrate, generate, studio). Not used at runtime:
// the app connects through PrismaService with DATABASE_URL.
//
// Migrations need a direct (non-pooled) connection, because Supabase's pooler
// (pgbouncer, port 6543) doesn't support the session features `prisma migrate`
// relies on. So the CLI uses DIRECT_URL (port 5432) when it is set, and
// otherwise DATABASE_URL, for setups with a single URL that supports
// migrations (a direct or Supabase session-pooler connection).
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Optional so `prisma generate` works without a database (e.g. in CI).
    url: process.env.DIRECT_URL || process.env.DATABASE_URL,
  },
});
