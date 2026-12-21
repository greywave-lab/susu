import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`. Requires Vite 8, which ships this option.
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    // Generous, because loading the Nest and Stellar SDK modules can be slow on a
    // busy CI runner.
    testTimeout: 15_000,
    hookTimeout: 15_000,
    include: ['**/*.spec.ts'],
  },
});
