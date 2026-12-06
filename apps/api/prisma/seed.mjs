import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { hash } from 'argon2';

/**
 * Fills a development database with the rows the catalogue can render, and creates the account
 * the admin signs in with.
 *
 * Plain `node`, outside the Nest container, wired in through `migrations.seed` in
 * `prisma.config.ts` — which is where Prisma 7 moved the hook, out of `package.json`. It reads
 * `process.env` directly, and that is not the thing the standards forbid: the rule is about
 * services, and there is no service here.
 *
 * The identifiers are fixed literals and every write is an `upsert`, so running it twice leaves
 * the same rows rather than a second copy of the catalogue. That is what makes it safe to invoke
 * as part of a routine `migrate dev`, which is exactly what the hook does.
 *
 * The one place "upsert" does not mean "write again" is the admin account, whose `update` half is
 * empty on purpose. The reasoning is beside the call.
 */

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const ENV_FILE = resolve(REPO_ROOT, '.env');

if (existsSync(ENV_FILE)) {
  process.loadEnvFile(ENV_FILE);
}

/**
 * Reads a variable this script cannot run without.
 *
 * Both callers report a missing variable the same way, and the message has to name the *variable*
 * rather than the symptom: the failure a reader will actually hit is a checkout whose `.env` was
 * never created, and "copy `.env.example`" is the whole fix.
 */
function requireEnv(name) {
  const value = process.env[name];

  if (value == null || value === '') {
    throw new Error(
      `${name} is not set. Copy \`.env.example\` to \`.env\` at the repository root.`,
    );
  }

  return value;
}

const DATABASE_URL = requireEnv('DATABASE_URL');

/**
 * The admin's credentials, read here and nowhere else.
 *
 * The API never reads either variable: once this has run, the credential lives in the database as
 * an argon2 hash, and the running application has no further use for the plaintext.
 */
const ADMIN_USERNAME = requireEnv('ADMIN_USERNAME');
const ADMIN_PASSWORD = requireEnv('ADMIN_PASSWORD');

/**
 * Photos are left null throughout: the repository holds no product images, and a placeholder URL
 * would render as a broken image rather than as the absence the components handle. The first
 * entry to add real ones replaces these nulls.
 *
 * `quantity` deliberately spans the stock thresholds — zero, low, and comfortable — and the last
 * entry is unpublished, so that the published filter and the stock badge are both visible in
 * development without editing the database by hand.
 *
 * The identifiers must be valid UUIDs as `ParseUUIDPipe` defines them, which is stricter than
 * Postgres: the column accepts a fourth group beginning with any hex digit, while the pipe
 * requires the RFC 4122 variant marker, so the group must start with `8`, `9`, `a` or `b`. An
 * identifier that misses it stores without complaint and then answers `400` on
 * `GET /api/public/products/:id` — every product in the catalogue unreachable, and nothing in
 * the database to say why. That is not hypothetical; it is how the first version of this list
 * was written.
 */
const PRODUCTS = [
  {
    id: '0f2b1c7a-6d3e-4a51-9b8c-1e2f3a4b5c60',
    name: 'Cartaz A3',
    description: 'Impressão em papel couché 300g, colorida, frente.',
    price: '12.50',
    quantity: 40,
    category: 'Cartazes',
    published: true,
  },
  {
    id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c61',
    name: 'Cartaz A2',
    description: 'Impressão em papel couché 300g, colorida, frente.',
    price: '19.90',
    quantity: 25,
    category: 'Cartazes',
    published: true,
  },
  {
    id: '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d62',
    name: 'Banner 2x1m em lona',
    description: 'Lona 440g com bastão e corda, impressão digital.',
    price: '89.00',
    quantity: 10,
    category: 'Banners',
    published: true,
  },
  {
    id: '3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e63',
    name: 'Banner 3x1m em lona',
    description: 'Lona 440g com bastão e corda, impressão digital.',
    price: '129.00',
    quantity: 0,
    category: 'Banners',
    published: true,
  },
  {
    id: '4d5e6f7a-8b9c-4d0e-9f2a-3b4c5d6e7f64',
    name: 'Cartão de visita — 100 unidades',
    description: 'Couché 300g, colorido, frente e verso.',
    price: '45.00',
    quantity: 3,
    category: 'Cartões',
    published: true,
  },
  {
    id: '5e6f7a8b-9c0d-4e1f-aa3b-4c5d6e7f8065',
    name: 'Adesivo vinil recortado',
    description: 'Vinil adesivo branco, recorte no formato.',
    price: '7.50',
    quantity: 120,
    category: 'Adesivos',
    published: true,
  },
  {
    id: '6f7a8b9c-0d1e-4f2a-bb4c-5d6e7f809166',
    name: 'Cartaz A1',
    description: 'Impressão em papel couché 300g, colorida, frente.',
    price: '32.00',
    quantity: 15,
    category: 'Cartazes',
    published: false,
  },
];

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) });

/**
 * Creates the admin account if it is absent, and does nothing to it if it is not.
 *
 * The `update` half is **empty**, and that is the whole point of this function. A seed that
 * rewrote `passwordHash` on every run would reset the password to whatever `.env` says — and,
 * once the endpoint that changes a password exists, would silently discard a password chosen
 * through it and end every active session on the way, because changing a password is what bumps
 * `tokenVersion`. After the first run the credential belongs to the database, not to this file.
 *
 * The cost is that editing `ADMIN_PASSWORD` afterwards has no effect. Deleting the row and
 * re-seeding is how you start over, which at least makes the reset deliberate rather than
 * something that happens on the next `migrate dev`.
 *
 * The hash is computed before the upsert, so it is also computed on runs that discard it — about
 * a tenth of a second, on a command that runs by hand, in exchange for not turning this into a
 * read-then-write that two concurrent seeds could both win.
 */
async function seedAdminUser() {
  const passwordHash = await hash(ADMIN_PASSWORD);

  await prisma.user.upsert({
    where: { username: ADMIN_USERNAME },
    create: { username: ADMIN_USERNAME, passwordHash },
    update: {},
  });
}

try {
  for (const product of PRODUCTS) {
    const { id, ...fields } = product;

    await prisma.product.upsert({ where: { id }, create: { id, ...fields }, update: fields });
  }

  await seedAdminUser();

  console.log(`Seeded ${PRODUCTS.length} products and ensured the admin account.`);
} finally {
  await prisma.$disconnect();
}
