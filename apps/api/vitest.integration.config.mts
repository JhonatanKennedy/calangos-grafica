import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * The integration tier: a module plus its real collaborators. It boots the actual Nest
 * application on an ephemeral loopback port and speaks to it over HTTP, which is the only way
 * to observe properties of the *bootstrap* — the global prefix, the module wiring — rather
 * than of a single method.
 *
 * A port is bound, but never a fixed one. The database is real and migrated; the queries this
 * tier runs go to Postgres rather than to a double.
 *
 * Nest resolves constructor injection from `design:paramtypes` decorator metadata, and this
 * transform is Vite's oxc pipeline rather than `tsc`. It emits them only because it
 * auto-discovers this workspace's `tsconfig.json`, which sets `experimentalDecorators` and
 * `emitDecoratorMetadata`. Removing either one does not fail a type-check — it fails at boot,
 * the first time an app whose providers inject by type is created. If a future Vitest stops
 * auto-discovering the file, the repair is `oxc: { decorator: { legacy: true,
 * emitDecoratorMetadata: true } }` here, not explicit `@Inject()` tokens on every constructor.
 */
const CONFIG_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(CONFIG_DIR, '../..');
const ENV_FILE = resolve(REPO_ROOT, '.env');

/**
 * `.env` lives at the repository root while a workspace script runs with the workspace as its
 * working directory, so the path is resolved from this file rather than from `process.cwd()`.
 * Node's own loader is used, which keeps this free of a `dotenv` dependency.
 */
if (existsSync(ENV_FILE)) {
  process.loadEnvFile(ENV_FILE);
}

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

/**
 * The key the tier's own sessions are signed with.
 *
 * Fixed and checked in, which would be indefensible for a real deployment and is exactly right
 * here: nothing these suites issue leaves the machine, and the alternative is worse. Reading
 * the developer's `JWT_SECRET` would make the tier's behaviour depend on a file that is not in
 * version control, so a suite could pass locally and fail on a machine whose `.env` was copied
 * from `.env.example` and never edited.
 *
 * It is set through `env` rather than read from `.env` for the same reason `DATABASE_URL` is:
 * the value this tier runs against is the tier's business, not the environment's.
 */
const TEST_JWT_SECRET = 'integration-tier-signing-key-not-used-outside-these-tests';

export default defineConfig({
  test: {
    include: ['test/integration/**/*.spec.ts'],
    environment: 'node',
    testTimeout: 30_000,
    /**
     * The application boots and reads `DATABASE_URL` through `ConfigService`, so pointing that
     * variable at the test database is what makes the whole tier run against the database
     * `globalSetup` migrates. Without it the suites would query whatever `DATABASE_URL` names in
     * `.env` — the development database — and truncating a table there would delete a
     * developer's rows. That is the same failure `globalSetup`'s `_test` check exists to prevent,
     * and it would not have been prevented.
     *
     * An empty object when the variable is unset: `globalSetup` is what reports a missing
     * `TEST_DATABASE_URL`, and it does so with a better message than an unset variable here.
     */
    env: {
      ...(TEST_DATABASE_URL == null ? {} : { DATABASE_URL: TEST_DATABASE_URL }),
      JWT_SECRET: TEST_JWT_SECRET,
    },
    /**
     * Suites in this tier run one at a time, because they share one real database.
     *
     * Each product suite clears the table before every test — which is what lets it assert
     * "the list returns every published product" rather than merely a subset — and two of them
     * running at once clear it out from under each other. The failure is not subtle when it
     * happens: it looks like a product that was inserted vanishing. `FIRST`'s *Independent*
     * would be violated either way, since the suites would be ordering-dependent.
     *
     * The cost is seconds, on a tier whose whole point is that it is slower than a unit test.
     */
    fileParallelism: false,
    // Creates the test database if it is missing and migrates it, so the tier is reachable with
    // only Docker and a `.env`. It also refuses a database whose name does not end in `_test`,
    // which is the guard that keeps the suites' truncation away from the development rows.
    globalSetup: ['test/integration/global-setup.mts'],
  },
});
