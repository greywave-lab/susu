import 'dotenv/config';
import { defineConfig } from 'vitest/config';

// Integration tests: the Prisma repositories against a real, migrated
// Postgres (DATABASE_URL from .env). Not run in CI.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.int-spec.ts'],
    fileParallelism: false,
  },
});
