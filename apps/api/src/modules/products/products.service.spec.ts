import { NotFoundException } from '@nestjs/common';
import { Prisma, type Product as ProductRow } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProductsRepository } from './products.repository';
import { ProductsService } from './products.service';

/**
 * The service against a hand-written fake repository: no container, no port, no database. What
 * the service does is pick a query and decide what a missing row means, and neither of those
 * needs Postgres to be interesting. `products.repository.spec.ts` is where the queries
 * themselves are exercised.
 */

const ROW: ProductRow = {
  id: '6f1d0d1e-3a4b-4c5d-8e9f-0a1b2c3d4e5f',
  name: 'Cartaz A3',
  description: null,
  price: new Prisma.Decimal('12.50'),
  photoUrl: null,
  quantity: 5,
  category: 'Cartaz',
  published: true,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
};

const ID = ROW.id;

interface FakeRepository {
  findPublished: ReturnType<typeof vi.fn>;
  findPublishedByCategory: ReturnType<typeof vi.fn>;
  findPublishedById: ReturnType<typeof vi.fn>;
}

/**
 * `ProductsRepository` keeps its `PrismaService` in a private field, and a private member makes
 * a class type nominal: no object literal satisfies it however exactly it matches. The cast is
 * what lets this suite run without the container or a database, which is the point of testing
 * the service in the unit tier. The cost is real and worth naming: this fake would not notice a
 * changed repository signature, so the integration tier is what covers that.
 */
function fakeRepository(): FakeRepository {
  return {
    findPublished: vi.fn(),
    findPublishedByCategory: vi.fn(),
    findPublishedById: vi.fn(),
  };
}

function buildService(repository: FakeRepository): ProductsService {
  const fake = repository as unknown as ProductsRepository;

  return new ProductsService(fake);
}

let repository: FakeRepository;
let service: ProductsService;

beforeEach(() => {
  repository = fakeRepository();
  service = buildService(repository);
});

describe('listPublic', () => {
  it('lists every published product when no category is given', async () => {
    repository.findPublished.mockResolvedValue([ROW]);

    const products = await service.listPublic();

    expect(products).toHaveLength(1);
    expect(repository.findPublished).toHaveBeenCalledOnce();
  });

  it('does not run the category query when no category is given', async () => {
    repository.findPublished.mockResolvedValue([]);

    await service.listPublic();

    expect(repository.findPublishedByCategory).not.toHaveBeenCalled();
  });

  it('narrows to the given category', async () => {
    repository.findPublishedByCategory.mockResolvedValue([ROW]);

    await service.listPublic('Cartaz');

    expect(repository.findPublishedByCategory).toHaveBeenCalledWith('Cartaz');
  });

  it('does not run the unfiltered query when a category is given', async () => {
    repository.findPublishedByCategory.mockResolvedValue([]);

    await service.listPublic('Cartaz');

    expect(repository.findPublished).not.toHaveBeenCalled();
  });

  it('treats no category and an empty category differently', async () => {
    repository.findPublished.mockResolvedValue([]);
    repository.findPublishedByCategory.mockResolvedValue([]);

    await service.listPublic('');

    // An empty string is a category the caller asked for, not the absence of one.
    expect(repository.findPublishedByCategory).toHaveBeenCalledWith('');
  });

  it('maps every row through the public whitelist', async () => {
    repository.findPublished.mockResolvedValue([ROW]);

    const [product] = await service.listPublic();

    expect(product).toEqual({
      id: ID,
      name: 'Cartaz A3',
      description: null,
      price: '12.50',
      photoUrl: null,
      quantity: 5,
      category: 'Cartaz',
    });
  });

  it('returns an empty list rather than throwing when nothing is published', async () => {
    repository.findPublished.mockResolvedValue([]);

    expect(await service.listPublic()).toEqual([]);
  });
});

describe('findPublicById', () => {
  it('returns the product mapped onto the public whitelist', async () => {
    repository.findPublishedById.mockResolvedValue(ROW);

    const product = await service.findPublicById(ID);

    expect(product).toEqual({
      id: ID,
      name: 'Cartaz A3',
      description: null,
      price: '12.50',
      photoUrl: null,
      quantity: 5,
      category: 'Cartaz',
    });
  });

  it('throws NotFound when the repository returns no row', async () => {
    repository.findPublishedById.mockResolvedValue(null);

    await expect(service.findPublicById(ID)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('answers an unpublished product and a missing one identically', async () => {
    const unpublishedId = '11111111-1111-4111-8111-111111111111';
    const missingId = '22222222-2222-4222-8222-222222222222';
    repository.findPublishedById.mockResolvedValue(null);

    const forUnpublished = await service
      .findPublicById(unpublishedId)
      .catch((error: unknown) => error);
    const forMissing = await service.findPublicById(missingId).catch((error: unknown) => error);

    // The catalog's spec requires the two responses to be the same, body included, so that a
    // visitor cannot tell a draft from a product that was never there.
    expect(forUnpublished).toBeInstanceOf(NotFoundException);
    expect((forUnpublished as NotFoundException).getResponse()).toEqual(
      (forMissing as NotFoundException).getResponse(),
    );
  });

  it('does not put the identifier in the not-found message', async () => {
    repository.findPublishedById.mockResolvedValue(null);

    const error = await service.findPublicById(ID).catch((thrown: unknown) => thrown);

    expect(JSON.stringify((error as NotFoundException).getResponse())).not.toContain(ID);
  });

  it('asks the repository for the identifier it was given', async () => {
    repository.findPublishedById.mockResolvedValue(ROW);

    await service.findPublicById(ID);

    expect(repository.findPublishedById).toHaveBeenCalledWith(ID);
  });
});
