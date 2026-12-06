import { describe, expect, it } from 'vitest';
import type { AdminProduct } from '@/lib/contracts';
import { EMPTY_CATALOGUE_MESSAGE } from './admin-product-list';
import {
  filterProducts,
  filteredSummary,
  filtersQueryString,
  hasActiveFilters,
  NO_FILTERS,
  NO_MATCHES_MESSAGE,
  normalizeName,
  parseProductFilters,
  type ProductFilters,
} from './admin-product-filters';

function product(overrides: Partial<AdminProduct> = {}): AdminProduct {
  return {
    id: 'product-1',
    name: 'Produto',
    description: null,
    price: '10.00',
    photoUrl: null,
    quantity: 1,
    category: 'Geral',
    published: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function filters(overrides: Partial<ProductFilters> = {}): ProductFilters {
  return { ...NO_FILTERS, ...overrides };
}

describe('parseProductFilters', () => {
  it('returns the defaults for an empty query string', () => {
    expect(parseProductFilters(new URLSearchParams())).toEqual(NO_FILTERS);
  });

  it('reads a trimmed name and both filter values', () => {
    const params = new URLSearchParams({
      q: '  banner ',
      publication: 'draft',
      stock: 'out',
    });

    expect(parseProductFilters(params)).toEqual({
      name: 'banner',
      publication: 'draft',
      stock: 'out-of-stock',
    });
  });

  it('falls back to all for values it did not write', () => {
    const params = new URLSearchParams({ publication: 'hidden', stock: 'maybe' });

    expect(parseProductFilters(params)).toEqual(NO_FILTERS);
  });

  it('treats a whitespace-only name as empty', () => {
    expect(parseProductFilters(new URLSearchParams({ q: '   ' })).name).toBe('');
  });
});

describe('filtersQueryString', () => {
  it('omits every default', () => {
    expect(filtersQueryString(NO_FILTERS)).toBe('');
  });

  it('serialises only the active filters', () => {
    expect(filtersQueryString(filters({ publication: 'published' }))).toBe('publication=published');
    expect(filtersQueryString(filters({ stock: 'in-stock' }))).toBe('stock=in');
  });

  it('encodes a name that carries spaces, accents, and a separator', () => {
    expect(filtersQueryString(filters({ name: 'cartão & arte' }))).toBe('q=cart%C3%A3o+%26+arte');
  });

  it('trims the name before writing it', () => {
    expect(filtersQueryString(filters({ name: '  banner  ' }))).toBe('q=banner');
  });
});

describe('hasActiveFilters', () => {
  it('is false when nothing is narrowed', () => {
    expect(hasActiveFilters(NO_FILTERS)).toBe(false);
  });

  it('is false for a whitespace-only name', () => {
    expect(hasActiveFilters(filters({ name: '   ' }))).toBe(false);
  });

  it('is true for each filter', () => {
    expect(hasActiveFilters(filters({ name: 'banner' }))).toBe(true);
    expect(hasActiveFilters(filters({ publication: 'draft' }))).toBe(true);
    expect(hasActiveFilters(filters({ stock: 'out-of-stock' }))).toBe(true);
  });
});

describe('normalizeName', () => {
  it('folds case', () => {
    expect(normalizeName('BANNER')).toBe('banner');
  });

  it('strips diacritics', () => {
    expect(normalizeName('Impressão')).toBe('impressao');
    expect(normalizeName('Cartão de visita')).toBe('cartao de visita');
  });

  it('trims surrounding whitespace', () => {
    expect(normalizeName('  banner  ')).toBe('banner');
  });
});

describe('filterProducts', () => {
  const catalogue = [
    product({ id: 'impressao', name: 'Impressão colorida', quantity: 3, published: true }),
    product({ id: 'banner', name: 'Banner em lona', quantity: 0, published: false }),
    product({ id: 'cartao', name: 'Cartão de visita', quantity: 0, published: true }),
    product({ id: 'adesivo', name: 'Adesivo recortado', quantity: 8, published: false }),
  ];

  it('returns every product when nothing is filtered', () => {
    expect(filterProducts(catalogue, NO_FILTERS)).toEqual(catalogue);
  });

  it('matches a partial name regardless of case and accents', () => {
    expect(filterProducts(catalogue, filters({ name: 'impressao' }))).toEqual([catalogue[0]]);
    expect(filterProducts(catalogue, filters({ name: 'CARTÃO' }))).toEqual([catalogue[2]]);
  });

  it('keeps only published products, and only drafts', () => {
    expect(filterProducts(catalogue, filters({ publication: 'published' }))).toEqual([
      catalogue[0],
      catalogue[2],
    ]);
    expect(filterProducts(catalogue, filters({ publication: 'draft' }))).toEqual([
      catalogue[1],
      catalogue[3],
    ]);
  });

  it('treats a positive quantity as in stock and zero as out of stock', () => {
    expect(filterProducts(catalogue, filters({ stock: 'in-stock' }))).toEqual([
      catalogue[0],
      catalogue[3],
    ]);
    expect(filterProducts(catalogue, filters({ stock: 'out-of-stock' }))).toEqual([
      catalogue[1],
      catalogue[2],
    ]);
  });

  it('combines every active filter with AND', () => {
    const visible = filterProducts(
      catalogue,
      filters({ name: 'banner', publication: 'draft', stock: 'out-of-stock' }),
    );

    expect(visible).toEqual([catalogue[1]]);
  });

  it('returns nothing when the filters exclude the whole catalogue', () => {
    expect(filterProducts(catalogue, filters({ name: 'inexistente' }))).toEqual([]);
  });

  it('does not mutate or reuse the input array', () => {
    const snapshot = structuredClone(catalogue);
    const visible = filterProducts(catalogue, filters({ publication: 'draft' }));

    expect(visible).not.toBe(catalogue);
    expect(catalogue).toEqual(snapshot);
  });
});

describe('filteredSummary', () => {
  it('puts the visible count against the total', () => {
    expect(filteredSummary(0, 12)).toBe('0 de 12 produtos');
    expect(filteredSummary(3, 12)).toBe('3 de 12 produtos');
  });

  it('keeps the singular noun when the total is one', () => {
    expect(filteredSummary(0, 1)).toBe('0 de 1 produto');
  });
});

describe('NO_MATCHES_MESSAGE', () => {
  it('is distinct from the empty-catalogue message', () => {
    expect(NO_MATCHES_MESSAGE).not.toBe(EMPTY_CATALOGUE_MESSAGE);
  });
});
