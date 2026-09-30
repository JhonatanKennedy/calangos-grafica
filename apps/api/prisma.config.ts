import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'prisma/config';

/**
 * Prisma 7 moved the connection URL out of `schema.prisma` and into this file. The schema now
 * declares only the provider, which keeps the credential out of a file that is committed.
 *
 * `.env` lives at the repository root while Prisma runs with the workspace as its working
 * directory, so the path is resolved from this file rather than from `process.cwd()`. Node's own
 * loader does the reading, which keeps this free of a `dotenv` dependency — the same approach
 * `vitest.integration.config.mts` takes.
 *
 * `__dirname`, not `import.meta.url`: this file compiles as CommonJS, matching the rest of the
 * API. Prisma supplies both when it loads the config, so the choice is made by `tsc`.
 */
const REPO_ROOT = resolve(__dirname, '../..');
const ENV_FILE = resolve(REPO_ROOT, '.env');

if (existsSync(ENV_FILE)) {
  process.loadEnvFile(ENV_FILE);
}

/**
 * Stands in for `DATABASE_URL` when it is not configured.
 *
 * `prisma generate` opens no connection, but it does load this file, and Prisma's own `env()`
 * helper resolves eagerly — so a missing `.env` would fail generation, and therefore the API's
 * build, on a checkout that has never run `cp .env.example .env`. The whole `.invalid` TLD is
 * reserved for names that cannot resolve, so a command that *does* connect fails against
 * `unconfigured.invalid` rather than against a plausible host it might have confused with a
 * real one.
 */
const UNCONFIGURED_DATABASE_URL =
  'postgresql://unconfigured@unconfigured.invalid:5432/unconfigured';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    url: process.env.DATABASE_URL ?? UNCONFIGURED_DATABASE_URL,
  },
  migrations: {
    /**
     * Where Prisma 7 keeps the seed hook; it left `package.json`'s `prisma.seed` behind. The
     * command runs with this workspace as its working directory, so the path is relative to
     * `apps/api` rather than to the repository root.
     *
     * `node` rather than a TypeScript runner: the script is plain ESM, and running it through
     * `tsx` or similar would add a dependency to execute a file that does not need compiling.
     */
    seed: 'node prisma/seed.mjs',
  },
});
