import { Prisma, type Product as ProductRow } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { toPublicProduct } from './product.mapper';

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
