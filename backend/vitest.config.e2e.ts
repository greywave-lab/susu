import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    // Generous, because loading the Nest and Stellar SDK modules can be slow on a
    // busy CI runner.
    testTimeout: 15_000,
    hookTimeout: 15_000,
    include: ['**/*.e2e-spec.ts'],
  },
});
