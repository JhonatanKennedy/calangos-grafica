import { describe, expect, it } from 'vitest';
import { parseAdminProduct, parseAdminProductList } from './admin-products';

/**
 * The read side of the admin boundary.
 *
 * A response body is a claim, not a fact, so what is asserted here is the difference between a
 * payload this app can render and one it must refuse: a missing field, a field of the wrong type,
 * and — the case that matters most — a payload that is really a *public* product, which parses as
 * nothing here rather than as a product that quietly claims to be unpublished.
 */

/** The ten fields the `product-management` spec names, as the API sends them. */
const PRODUCT = {
  id: '6f1d0d1e-3a4b-4c5d-8e9f-0a1b2c3d4e5f',
  name: 'Cartaz A3',
  description: null,
  price: '12.50',
  photoUrl: null,
  quantity: 5,
  category: 'Cartazes',
  published: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

describe('parseAdminProduct', () => {
  it('reads the ten fields the API sends', () => {
    expect(parseAdminProduct(PRODUCT)).toEqual(PRODUCT);
  });

  it('drops a field the console has never heard of', () => {
    const withExtra = { ...PRODUCT, supplier: 'Gráfica Central' };

    expect(parseAdminProduct(withExtra)).toEqual(PRODUCT);
  });

  it('carries a description and a photo through when they are set', () => {
    const described = {
      ...PRODUCT,
      description: 'Papel couché 300g.',
      photoUrl: 'https://example.test/cartaz.jpg',
    };

    expect(parseAdminProduct(described)).toMatchObject({
      description: 'Papel couché 300g.',
      photoUrl: 'https://example.test/cartaz.jpg',
    });
  });

  it('keeps the price as the string it arrived as', () => {
    expect(parseAdminProduct(PRODUCT).price).toBe('12.50');
  });

  it.each([
    ['a missing name', { ...PRODUCT, name: undefined }],
    ['a quantity that is not a number', { ...PRODUCT, quantity: '5' }],
    ['a published flag that is not a boolean', { ...PRODUCT, published: 'false' }],
    ['no timestamps at all', { ...PRODUCT, createdAt: undefined, updatedAt: undefined }],
    ['a null description that is a number instead', { ...PRODUCT, description: 3 }],
  ])('refuses %s', (_description, payload) => {
    expect(() => parseAdminProduct(payload)).toThrow();
  });

  it('refuses a public product, which is the payload it must never accept', () => {
    // The public whitelist has seven fields and no `published`. Reading one as an admin product
    // would produce a product that claims to be unpublished and has no timestamps — a wrong answer
    // that would look like data rather than like a fault.
    const publicShape = {
      id: PRODUCT.id,
      name: PRODUCT.name,
      description: PRODUCT.description,
      price: PRODUCT.price,
      photoUrl: PRODUCT.photoUrl,
      quantity: PRODUCT.quantity,
      category: PRODUCT.category,
    };

    expect(() => parseAdminProduct(publicShape)).toThrow();
  });

  it.each([null, undefined, 'Cartaz A3', 42, ['Cartaz A3']])(
    'refuses a body that is not an object: %s',
    (value) => {
      expect(() => parseAdminProduct(value)).toThrow();
    },
  );
});

describe('parseAdminProductList', () => {
  it('reads every product in the list', () => {
    expect(parseAdminProductList([PRODUCT, PRODUCT])).toHaveLength(2);
  });

  it('reads an empty catalogue as an empty list', () => {
    expect(parseAdminProductList([])).toEqual([]);
  });

  it('refuses a body that is not a list', () => {
    expect(() => parseAdminProductList(PRODUCT)).toThrow();
  });

  it('refuses the whole list when one entry does not parse', () => {
    // Not a filtered list: a payload with one bad entry is a payload this app does not understand,
    // and rendering the rest would hide that.
    expect(() => parseAdminProductList([PRODUCT, { id: 'a' }])).toThrow();
  });
});
