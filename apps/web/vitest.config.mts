import { defineConfig } from 'vitest/config';

/**
 * The unit tier for the web app. Everything here is a pure function under `lib/`, so the
 * environment is `node` and no DOM is needed — which is also why no `jsdom` dependency exists.
 *
 * Component rendering is deliberately not covered: the project writes no end-to-end tests, and
 * the rules that would otherwise be buried in a component are supposed to live in `lib/` where
 * this config can reach them.
 */
export default defineConfig({
  test: {
    include: ['lib/**/*.spec.ts'],
    environment: 'node',
  },
});
