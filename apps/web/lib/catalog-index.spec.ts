import { describe, expect, it } from 'vitest';
import { catalogIndex } from './catalog-index';
import type { Product } from './contracts';

const product = (category: string): Product => ({
  id: category,
  name: category,
  description: null,
  price: '10.00',
  photoUrl: null,
  quantity: 1,
  category,
});

describe('catalogIndex', () => {
  it('returns no entries for an empty catalog', () => {
    expect(catalogIndex([])).toEqual([]);
  });

  it('counts the products in each category', () => {
    expect(catalogIndex([product('Cartazes'), product('Banners'), product('Cartazes')])).toEqual([
      { category: 'Cartazes', count: 2 },
      { category: 'Banners', count: 1 },
    ]);
  });

  it('keeps the order in which each category first appears', () => {
    const entries = catalogIndex([product('Banners'), product('Cartões'), product('Banners')]);

    expect(entries.map((entry) => entry.category)).toEqual(['Banners', 'Cartões']);
  });

  it('does not mutate the products it receives', () => {
    const products = [product('Cartazes')];
    const snapshot = structuredClone(products);

    catalogIndex(products);

    expect(products).toEqual(snapshot);
  });
});
