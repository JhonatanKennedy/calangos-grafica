import { defineConfig } from 'vitest/config';

/**
 * The unit tier: one function or class, no I/O. Integration tests live under
 * `test/integration/` and run from `vitest.integration.config.ts`, so the two tiers cannot
 * silently collect each other's files.
 */
export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts'],
    environment: 'node',
  },
});
