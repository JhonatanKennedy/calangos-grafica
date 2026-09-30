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

export default defineConfig({
  test: {
    include: ['test/integration/**/*.spec.ts'],
    environment: 'node',
    testTimeout: 30_000,
  },
});
