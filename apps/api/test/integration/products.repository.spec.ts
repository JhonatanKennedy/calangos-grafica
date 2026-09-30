import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../../src/app.module';
import { ProductsRepository } from '../../src/modules/products/products.repository';
import { PrismaService } from '../../src/prisma/prisma.service';

/**
 * The repository against real Postgres. Every assertion here is about SQL the repository
 * generates — the `where`, the `orderBy` — so a double would test nothing: it would assert that
 * the code called the double with the arguments the code passed it.
 *
 * Rows are inserted through Prisma rather than through the repository under test, so a bug in
 * the repository cannot make its own input.
 */

const CATEGORY = 'Cartaz';
const OTHER_CATEGORY = 'Banner';

let app: INestApplication;
let prisma: PrismaService;
let repository: ProductsRepository;

interface NewProduct {
  name: string;
  category?: string;
  published?: boolean;
}

async function insertProduct({
  name,
  category = CATEGORY,
  published = true,
}: NewProduct): Promise<{ id: string }> {
  return prisma.product.create({
    data: { name, category, published, price: '12.50', quantity: 5 },
    select: { id: true },
  });
}

beforeAll(async () => {
  app = await NestFactory.create(AppModule, { logger: false });
  // `init()` rather than `listen()`: this suite is about queries, so no port is bound, but the
  // module lifecycle still runs — which is what connects `PrismaService`.
  await app.init();

  prisma = app.get(PrismaService);
  repository = app.get(ProductsRepository);
});

afterAll(async () => {
  await app.close();
});

beforeEach(async () => {
  await prisma.product.deleteMany();
});

describe('the integration tier database', () => {
  it('is the test database, not the development one', async () => {
    const databases = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
    const [database] = databases;

    // The suites delete every row in the table between tests, so if this ever fails the run has
    // been truncating a database somebody browses. It is asserted rather than assumed because
    // the application reads `DATABASE_URL` through `ConfigService`, and whether the value this
    // suite's config injects survives that layer is not something a reader can see.
    expect(database?.name).toMatch(/_test$/);
  });
});

describe('findPublished', () => {
  it('returns an empty array when the table is empty', async () => {
    expect(await repository.findPublished()).toEqual([]);
  });

  it('orders the catalogue by name', async () => {
    await insertProduct({ name: 'Zebra' });
    await insertProduct({ name: 'Abelha' });
    await insertProduct({ name: 'Mouse' });

    const products = await repository.findPublished();

    expect(products.map((product) => product.name)).toEqual(['Abelha', 'Mouse', 'Zebra']);
  });

  it('omits unpublished products', async () => {
    await insertProduct({ name: 'Publicado' });
    await insertProduct({ name: 'Rascunho', published: false });

    const products = await repository.findPublished();

    expect(products.map((product) => product.name)).toEqual(['Publicado']);
  });

  it('returns an empty array when nothing is published', async () => {
    await insertProduct({ name: 'Rascunho', published: false });

    expect(await repository.findPublished()).toEqual([]);
  });
});

describe('findPublishedByCategory', () => {
  it('returns only the requested category', async () => {
    await insertProduct({ name: 'Cartaz pequeno' });
    await insertProduct({ name: 'Banner grande', category: OTHER_CATEGORY });

    const products = await repository.findPublishedByCategory(CATEGORY);

    expect(products.map((product) => product.name)).toEqual(['Cartaz pequeno']);
  });

  it('matches the category exactly', async () => {
    await insertProduct({ name: 'Cartaz pequeno', category: CATEGORY });

    expect(await repository.findPublishedByCategory('cartaz')).toEqual([]);
  });

  it('omits an unpublished product in the requested category', async () => {
    await insertProduct({ name: 'Rascunho', published: false });

    expect(await repository.findPublishedByCategory(CATEGORY)).toEqual([]);
  });

  it('returns an empty array on an empty table', async () => {
    expect(await repository.findPublishedByCategory(CATEGORY)).toEqual([]);
  });
});

describe('findPublishedById', () => {
  it('returns the published product', async () => {
    const { id } = await insertProduct({ name: 'Cartaz pequeno' });

    const product = await repository.findPublishedById(id);

    expect(product?.name).toBe('Cartaz pequeno');
  });

  it('returns null for an unpublished product', async () => {
    const { id } = await insertProduct({ name: 'Rascunho', published: false });

    expect(await repository.findPublishedById(id)).toBeNull();
  });

  it('returns null for an identifier that does not exist', async () => {
    const absentId = '00000000-0000-0000-0000-000000000000';

    expect(await repository.findPublishedById(absentId)).toBeNull();
  });
});
