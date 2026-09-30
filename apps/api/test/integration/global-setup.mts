import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

/**
 * Prepares the database the integration tier runs against, so that `npm run test:integration`
 * works in one step on a checkout where that database has never existed.
 *
 * The tier runs against Postgres rather than a double, and the suites truncate tables between
 * tests. Both of those are only legitimate against a database nobody browses, which is why the
 * first thing this does is refuse to run against one whose name does not end in `_test` — before
 * it migrates or deletes anything.
 *
 * `CREATE DATABASE` goes through Prisma rather than through a `pg` client, which is what keeps
 * `pg` out of the approved-dependency table: it is the adapter's own direct dependency, not
 * ours. Prisma sends a parameterless raw statement as a statement of its own rather than
 * wrapping it in a transaction, and Postgres refuses `CREATE DATABASE` inside one — so this
 * works, but for a reason worth knowing rather than assuming.
 */
const TEST_DATABASE_URL_KEY = 'TEST_DATABASE_URL';

/**
 * A database name is only ever accepted for suffix, not for content, and this is the content
 * rule. It exists because the name is interpolated into `CREATE DATABASE`, which takes an
 * identifier rather than a bind parameter, so it cannot be parameterised.
 */
const SAFE_DATABASE_NAME = /^[A-Za-z0-9_]+$/;
const REQUIRED_SUFFIX = '_test';

/** The instance's maintenance database: the one that exists before any of ours do. */
const MAINTENANCE_DATABASE = 'postgres';

/** `test/integration/global-setup.ts` → `apps/api`, where Prisma's config and schema live. */
const API_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const PRISMA_CLI = createRequire(import.meta.url).resolve('prisma/build/index.js');

export async function setup(): Promise<void> {
  const connectionString = readTestDatabaseUrl();
  const databaseName = readTestDatabaseName(connectionString);

  await createDatabaseIfAbsent(connectionString, databaseName);

  migrate(connectionString);
}

function readTestDatabaseUrl(): string {
  const connectionString = process.env[TEST_DATABASE_URL_KEY];

  if (connectionString == null || connectionString === '') {
    throw new Error(
      `${TEST_DATABASE_URL_KEY} is not set, and the integration tier runs against a real, migrated ` +
        'database. Copy `.env.example` to `.env` at the repository root and start Postgres with ' +
        '`docker compose up -d`.',
    );
  }

  return connectionString;
}

function readTestDatabaseName(connectionString: string): string {
  // A URL's pathname keeps its leading slash; the database name is what follows it.
  const name = new URL(connectionString).pathname.slice(1);

  if (!name.endsWith(REQUIRED_SUFFIX)) {
    throw new Error(
      `Refusing to run. ${TEST_DATABASE_URL_KEY} names the database "${name}", which does not end ` +
        `in "${REQUIRED_SUFFIX}". These suites truncate tables, so the database has to be one nobody ` +
        `browses — point it at a dedicated database such as "calangos${REQUIRED_SUFFIX}" rather than ` +
        'at the development one.',
    );
  }

  if (!SAFE_DATABASE_NAME.test(name)) {
    throw new Error(
      `Refusing to run. ${TEST_DATABASE_URL_KEY} names the database "${name}", which is not a plain ` +
        `identifier.`,
    );
  }

  return name;
}

async function createDatabaseIfAbsent(
  connectionString: string,
  databaseName: string,
): Promise<void> {
  const maintenanceUrl = new URL(connectionString);
  maintenanceUrl.pathname = `/${MAINTENANCE_DATABASE}`;

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: maintenanceUrl.href }),
  });

  try {
    const existing = await prisma.$queryRaw<{ datname: string }[]>`
      SELECT datname FROM pg_database WHERE datname = ${databaseName}
    `;

    if (existing.length > 0) return;

    // The name is checked against `SAFE_DATABASE_NAME` on the way in, which is what makes an
    // interpolated identifier safe here.
    await prisma.$executeRawUnsafe(`CREATE DATABASE "${databaseName}"`);
  } finally {
    // `PrismaClient` here is a bare instance, not a provider Nest disposes, so this is the only
    // thing that closes the pool.
    await prisma.$disconnect();
  }
}

function migrate(connectionString: string): void {
  const { status } = spawnSync(process.execPath, [PRISMA_CLI, 'migrate', 'deploy'], {
    cwd: API_ROOT,
    // `prisma.config.ts` takes the datasource URL from this variable, and replacing it here is
    // what points the migration at the test database rather than the development one. The
    // config file also loads the root `.env`, but an environment variable that is already set
    // wins over the file, which is what makes this work — verified, not assumed.
    env: { ...process.env, DATABASE_URL: connectionString },
    stdio: 'inherit',
  });

  if (status !== 0) {
    throw new Error(
      'prisma migrate deploy failed against TEST_DATABASE_URL; see the output above.',
    );
  }
}
