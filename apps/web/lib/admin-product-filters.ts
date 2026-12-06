/**
 * The console's product filters: URL state, matching rules, and the text they produce.
 *
 * Nothing here touches React or the network. The list calls these functions while rendering the
 * data it already has, which keeps the rules testable in the unit tier and keeps a filter change
 * from turning into a request. The URL is the durable record of what is filtered; see
 * `openspec/changes/add-admin-product-filters/design.md`, decision D5.
 */

import type { AdminProduct } from '@/lib/contracts';
import { catalogueSummary } from './admin-product-list';

export type PublicationFilter = 'all' | 'published' | 'draft';
export type StockFilter = 'all' | 'in-stock' | 'out-of-stock';

/** The filters that can narrow the list. An empty name and two `all` values mean no filtering. */
export interface ProductFilters {
  readonly name: string;
  readonly publication: PublicationFilter;
  readonly stock: StockFilter;
}

export const NO_FILTERS: ProductFilters = {
  name: '',
  publication: 'all',
  stock: 'all',
};

/** What `parseProductFilters` needs; both `URLSearchParams` and Next's variant satisfy it. */
export interface FilterParams {
  get(name: string): string | null;
}

const NAME_PARAM = 'q';
const PUBLICATION_PARAM = 'publication';
const STOCK_PARAM = 'stock';

const PUBLISHED_VALUE = 'published';
const DRAFT_VALUE = 'draft';
const IN_STOCK_VALUE = 'in';
const OUT_OF_STOCK_VALUE = 'out';

/** A stock count of zero is the only out-of-stock state; negative counts are not expected. */
const OUT_OF_STOCK_QUANTITY = 0;
const COMBINING_MARKS = /[̀-ͯ]/g;

/**
 * Reads filters from a query string.
 *
 * The URL is editable by a person, so a value this app did not write falls back to the default
 * instead of failing the render. The name is trimmed here once, so every later comparison sees
 * the same value.
 */
export function parseProductFilters(params: FilterParams): ProductFilters {
  return {
    name: (params.get(NAME_PARAM) ?? '').trim(),
    publication: parsePublication(params.get(PUBLICATION_PARAM)),
    stock: parseStock(params.get(STOCK_PARAM)),
  };
}

function parsePublication(raw: string | null): PublicationFilter {
  if (raw === PUBLISHED_VALUE) return 'published';
  if (raw === DRAFT_VALUE) return 'draft';
  return 'all';
}

function parseStock(raw: string | null): StockFilter {
  if (raw === IN_STOCK_VALUE) return 'in-stock';
  if (raw === OUT_OF_STOCK_VALUE) return 'out-of-stock';
  return 'all';
}

/**
 * The query string for a filter set, without the leading `?`.
 *
 * Defaults are omitted so an unfiltered console keeps a clean `/admin` URL. `URLSearchParams`
 * handles encoding, which matters for names carrying spaces, accents, or `&`.
 */
export function filtersQueryString(filters: ProductFilters): string {
  const params = new URLSearchParams();
  const name = filters.name.trim();

  if (name !== '') params.set(NAME_PARAM, name);
  if (filters.publication === 'published') params.set(PUBLICATION_PARAM, PUBLISHED_VALUE);
  if (filters.publication === 'draft') params.set(PUBLICATION_PARAM, DRAFT_VALUE);
  if (filters.stock === 'in-stock') params.set(STOCK_PARAM, IN_STOCK_VALUE);
  if (filters.stock === 'out-of-stock') params.set(STOCK_PARAM, OUT_OF_STOCK_VALUE);

  return params.toString();
}

/** Whether anything is actually narrowed. Whitespace-only names do not count. */
export function hasActiveFilters(filters: ProductFilters): boolean {
  return filters.name.trim() !== '' || filters.publication !== 'all' || filters.stock !== 'all';
}

/**
 * Folds a name for comparison: case, accents, and surrounding whitespace stop mattering, so
 * `impressao` finds `Impressão`.
 */
export function normalizeName(value: string): string {
  return value.normalize('NFD').replace(COMBINING_MARKS, '').toLowerCase().trim();
}

/**
 * The products that satisfy every active filter.
 *
 * Returns a new array and leaves the input untouched — the Query cache hands this list out, and
 * mutating it would edit server data in place.
 */
export function filterProducts(
  products: readonly AdminProduct[],
  filters: ProductFilters,
): AdminProduct[] {
  const needle = normalizeName(filters.name);

  return products.filter((product) => {
    if (needle !== '' && !normalizeName(product.name).includes(needle)) return false;
    if (!matchesPublication(product, filters.publication)) return false;
    return matchesStock(product, filters.stock);
  });
}

function matchesPublication(product: AdminProduct, filter: PublicationFilter): boolean {
  if (filter === 'published') return product.published;
  if (filter === 'draft') return !product.published;
  return true;
}

function matchesStock(product: AdminProduct, filter: StockFilter): boolean {
  if (filter === 'in-stock') return product.quantity > OUT_OF_STOCK_QUANTITY;
  if (filter === 'out-of-stock') return product.quantity === OUT_OF_STOCK_QUANTITY;
  return true;
}

/**
 * How many of the catalogue's products the filters leave visible, as a sentence: `0 de 12
 * produtos`. The total keeps the plural decision, so the count reads naturally at one product.
 */
export function filteredSummary(shown: number, total: number): string {
  return `${shown} de ${catalogueSummary(total)}`;
}

/** Shown when the catalogue has products but none match the active filters. */
export const NO_MATCHES_MESSAGE = 'Nenhum produto corresponde aos filtros.';
