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
  findAll: ReturnType<typeof vi.fn>;
  findById: ReturnType<typeof vi.fn>;
  create: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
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
    findAll: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  };
}

/** The row the admin's write half stores: the same product, as a draft. */
const DRAFT_ROW: ProductRow = {
  ...ROW,
  published: false,
};

/**
 * The body a request is checked against before it reaches the service, so these tests vary the
 * DTO and not the payload. It satisfies `CreateProductDto` — name, price, quantity, category —
 * and nothing else, which is what makes "the optional fields default" observable.
 */
const CREATE_INPUT = {
  name: 'Cartaz A3',
  price: '12.50',
  quantity: 5,
  category: 'Cartaz',
};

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

/*
 * The admin's half. Three things are being checked here and none of them is Prisma: that the
 * publication state is a *decision the service makes* rather than a value a request supplies, that
 * an update carries the fields the caller sent and no others, and that a missing row becomes a
 * `404` on every route that names one identifier.
 */

describe('listAll', () => {
  it('returns the drafts an admin has to be able to see', async () => {
    repository.findAll.mockResolvedValue([ROW, DRAFT_ROW]);

    const products = await service.listAll();

    // The public list filters on `published`; this one must not, or the console could never show
    // the one product whose editing is the reason to open it.
    expect(products).toHaveLength(2);
    expect(repository.findPublished).not.toHaveBeenCalled();
  });

  it('maps every row through the admin shape, publication state and timestamps included', async () => {
    repository.findAll.mockResolvedValue([DRAFT_ROW]);

    const [product] = await service.listAll();

    expect(product).toEqual({
      id: ID,
      name: 'Cartaz A3',
      description: null,
      price: '12.50',
      photoUrl: null,
      quantity: 5,
      category: 'Cartaz',
      published: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    });
  });

  it('returns an empty list rather than throwing when there are no products at all', async () => {
    repository.findAll.mockResolvedValue([]);

    expect(await service.listAll()).toEqual([]);
  });
});

describe('findById', () => {
  it('answers with an unpublished product, which is the whole difference from the public route', async () => {
    repository.findById.mockResolvedValue(DRAFT_ROW);

    const product = await service.findById(ID);

    expect(product.published).toBe(false);
    // The public lookup is never used here: it would answer "nothing" for exactly the row an
    // admin opened the console to edit.
    expect(repository.findPublishedById).not.toHaveBeenCalled();
  });

  it('throws NotFound when the repository returns no row', async () => {
    repository.findById.mockResolvedValue(null);

    await expect(service.findById(ID)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('asks the repository for the identifier it was given', async () => {
    repository.findById.mockResolvedValue(ROW);

    await service.findById(ID);

    expect(repository.findById).toHaveBeenCalledWith(ID);
  });
});

describe('create', () => {
  beforeEach(() => {
    repository.create.mockResolvedValue(DRAFT_ROW);
  });

  it('stores a product registered without a publication state as a draft', async () => {
    await service.create(CREATE_INPUT);

    // The rule, not a default: registering a product must never publish it as a side effect, so a
    // product that appears in the catalogue was always published deliberately.
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ published: false }));
  });

  it('stores a product as published when the caller asked for it', async () => {
    await service.create({ ...CREATE_INPUT, published: true });

    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ published: true }));
  });

  it('writes the nullable fields as null rather than leaving them out', async () => {
    await service.create(CREATE_INPUT);

    // Absent on the way in is a value by the time it is stored: a row's description is null, and
    // Prisma would otherwise fall back to the schema's default rather than to this contract's.
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ description: null, photoUrl: null }),
    );
  });

  it('writes the fields the caller did send', async () => {
    await service.create({
      ...CREATE_INPUT,
      description: 'Papel couché 300g.',
      photoUrl: 'https://example.test/cartaz.jpg',
    });

    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Cartaz A3',
        price: '12.50',
        quantity: 5,
        category: 'Cartaz',
        description: 'Papel couché 300g.',
        photoUrl: 'https://example.test/cartaz.jpg',
      }),
    );
  });

  it('answers with the stored row through the admin mapper', async () => {
    const product = await service.create(CREATE_INPUT);

    expect(product.published).toBe(false);
    expect(product.createdAt).toBe('2026-01-01T00:00:00.000Z');
  });
});

describe('update', () => {
  beforeEach(() => {
    repository.update.mockResolvedValue(ROW);
  });

  it('sends only the fields the caller sent', async () => {
    await service.update(ID, { name: 'Cartaz A2' });

    // The contract of `PATCH`: everything absent from the request is absent from the statement,
    // which is what leaves the other columns exactly as they were.
    expect(repository.update).toHaveBeenCalledWith(ID, { name: 'Cartaz A2' });
  });

  it('sends an empty change set when the body was empty', async () => {
    await service.update(ID, {});

    expect(repository.update).toHaveBeenCalledWith(ID, {});
  });

  it('treats zero and false as values rather than as absences', async () => {
    await service.update(ID, { quantity: 0, published: false });

    // The bug `!== undefined` exists to prevent: a truthiness check would read both of these as
    // "the caller said nothing" and send an empty update.
    expect(repository.update).toHaveBeenCalledWith(ID, { quantity: 0, published: false });
  });

  it('applies the publication state through the service', async () => {
    const unpublished = { ...ROW, published: false };
    repository.update.mockResolvedValue(unpublished);

    const product = await service.update(ID, { published: false });

    // Publication is a state transition the service owns, so the console unpublishes a product by
    // sending a field to this route — it never writes the column itself.
    expect(repository.update).toHaveBeenCalledWith(ID, { published: false });
    expect(product.published).toBe(false);
  });

  it('passes a null description through, which is how a description is cleared', async () => {
    await service.update(ID, { description: null });

    expect(repository.update).toHaveBeenCalledWith(ID, { description: null });
  });

  it('does not invent a description when the caller left it out', async () => {
    await service.update(ID, { name: 'Cartaz A2' });

    expect(repository.update).toHaveBeenCalledWith(ID, { name: 'Cartaz A2' });
  });

  it('throws NotFound when the repository reports no such row', async () => {
    repository.update.mockResolvedValue(null);

    await expect(service.update(ID, { name: 'Cartaz A2' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('answers with the updated row through the admin mapper', async () => {
    const product = await service.update(ID, { name: 'Cartaz A2' });

    expect(product.updatedAt).toBe('2026-01-02T00:00:00.000Z');
  });
});

describe('remove', () => {
  it('answers with the row that was removed', async () => {
    repository.remove.mockResolvedValue(ROW);

    const product = await service.remove(ID);

    // Returned rather than discarded so the route has something to report: a `DELETE` that says
    // nothing is indistinguishable, in a response log, from one that was refused.
    expect(product.id).toBe(ID);
    expect(repository.remove).toHaveBeenCalledWith(ID);
  });

  it('throws NotFound when there was no such row', async () => {
    repository.remove.mockResolvedValue(null);

    await expect(service.remove(ID)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('does not filter on publication, so a draft can be deleted', async () => {
    repository.remove.mockResolvedValue(DRAFT_ROW);

    const product = await service.remove(ID);

    expect(product.published).toBe(false);
  });
});
