import { Prisma, type Product as ProductRow } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { toAdminProduct, toPublicProduct } from './product.mapper';

/**
 * A pure function, so this is a unit test: no container, no port, no database. The row is
 * written out in full rather than built by a helper, because the point of the suite is to see
 * every column the mapper is handed and which of them come back.
 */
const ROW: ProductRow = {
  id: '6f1d0d1e-3a4b-4c5d-8e9f-0a1b2c3d4e5f',
  name: 'Cartaz A3',
  description: 'Impressão em papel couché.',
  price: new Prisma.Decimal('12.50'),
  photoUrl: 'https://example.test/cartaz.jpg',
  quantity: 5,
  category: 'Cartaz',
  published: true,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
};

const PUBLIC_KEYS = ['category', 'description', 'id', 'name', 'photoUrl', 'price', 'quantity'];

/**
 * The public seven plus the three the admin console needs. Written out rather than derived from
 * `PUBLIC_KEYS`, because the point of the assertion is that the two sets are known independently:
 * a `[...PUBLIC_KEYS, …]` here would make a field added to the public list appear in the admin one
 * without anyone deciding it should, which is the leak these two tests exist to catch.
 */
const ADMIN_KEYS = [
  'category',
  'createdAt',
  'description',
  'id',
  'name',
  'photoUrl',
  'price',
  'published',
  'quantity',
  'updatedAt',
];

describe('toPublicProduct', () => {
  it('returns exactly the seven public fields', () => {
    expect(Object.keys(toPublicProduct(ROW)).sort()).toEqual(PUBLIC_KEYS);
  });

  it('never returns published or the timestamps', () => {
    const product = toPublicProduct(ROW);

    expect(product).not.toHaveProperty('published');
    expect(product).not.toHaveProperty('createdAt');
    expect(product).not.toHaveProperty('updatedAt');
  });

  it('renders the stored price with two decimal places', () => {
    expect(toPublicProduct(ROW).price).toBe('12.50');
  });

  it('renders a whole price with two decimal places', () => {
    const row = { ...ROW, price: new Prisma.Decimal('12') };

    expect(toPublicProduct(row).price).toBe('12.00');
  });

  it('keeps a null description as a null rather than dropping the key', () => {
    const row = { ...ROW, description: null };

    expect(toPublicProduct(row).description).toBeNull();
    expect(Object.keys(toPublicProduct(row))).toHaveLength(PUBLIC_KEYS.length);
  });

  it('keeps a null photoUrl as a null rather than dropping the key', () => {
    const row = { ...ROW, photoUrl: null };

    expect(toPublicProduct(row).photoUrl).toBeNull();
    expect(Object.keys(toPublicProduct(row))).toHaveLength(PUBLIC_KEYS.length);
  });

  it('carries the remaining fields through unchanged', () => {
    expect(toPublicProduct(ROW)).toMatchObject({
      id: ROW.id,
      name: 'Cartaz A3',
      quantity: 5,
      category: 'Cartaz',
    });
  });

  it('does not mutate the row it was given', () => {
    const row = { ...ROW };

    toPublicProduct(row);

    expect(row).toEqual(ROW);
  });
});

describe('toAdminProduct', () => {
  it('returns exactly the ten admin fields', () => {
    expect(Object.keys(toAdminProduct(ROW)).sort()).toEqual(ADMIN_KEYS);
  });

  it('returns the three fields the public surface may not have', () => {
    expect(toAdminProduct(ROW)).toMatchObject({
      published: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    });
  });

  it('renders the stored price with two decimal places, as the public surface does', () => {
    expect(toAdminProduct(ROW).price).toBe('12.50');
  });

  it('renders a whole price with two decimal places', () => {
    const row = { ...ROW, price: new Prisma.Decimal('12') };

    expect(toAdminProduct(row).price).toBe('12.00');
  });

  it('reports an unpublished product as unpublished rather than hiding it', () => {
    const row = { ...ROW, published: false };

    expect(toAdminProduct(row).published).toBe(false);
  });

  it('keeps a null description and a null photoUrl as nulls', () => {
    const row = { ...ROW, description: null, photoUrl: null };
    const product = toAdminProduct(row);

    expect(product.description).toBeNull();
    expect(product.photoUrl).toBeNull();
    expect(Object.keys(product)).toHaveLength(ADMIN_KEYS.length);
  });

  it('carries the remaining fields through unchanged', () => {
    expect(toAdminProduct(ROW)).toMatchObject({
      id: ROW.id,
      name: 'Cartaz A3',
      quantity: 5,
      category: 'Cartaz',
    });
  });

  it('does not mutate the row it was given', () => {
    const row = { ...ROW };

    toAdminProduct(row);

    expect(row).toEqual(ROW);
  });
});

describe('The two shapes stay separate', () => {
  it('keeps the public shape at seven fields while the admin shape has ten', () => {
    expect(Object.keys(toPublicProduct(ROW))).toHaveLength(PUBLIC_KEYS.length);
    expect(Object.keys(toAdminProduct(ROW))).toHaveLength(ADMIN_KEYS.length);
    expect(PUBLIC_KEYS.length).toBeLessThan(ADMIN_KEYS.length);
  });

  it('gives the public surface no field the admin surface did not already have', () => {
    // Every public field is also an admin field; the reverse is what must stay false. If this
    // ever fails, the public mapper has grown something the admin shape does not describe.
    expect(PUBLIC_KEYS.every((key) => ADMIN_KEYS.includes(key))).toBe(true);
  });

  it('withholds published and the timestamps from the public shape and only from it', () => {
    const withheld = ['published', 'createdAt', 'updatedAt'];

    for (const field of withheld) {
      expect(ADMIN_KEYS).toContain(field);
      expect(PUBLIC_KEYS).not.toContain(field);
    }
  });
});
