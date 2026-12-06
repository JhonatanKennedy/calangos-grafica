import type { Product } from './contracts';

export interface CatalogIndexEntry {
  readonly category: string;
  readonly count: number;
}

/**
 * Counts the catalog's published products by category, keeping the order in which each category
 * first appears in the catalog.
 *
 * First appearance rather than alphabetical order: the index line is printed above the plates,
 * and matching the order the plates are read in is what makes it an index rather than a second,
 * unrelated sorting of the same data.
 *
 * A `Map` keeps insertion order and makes the count a single pass. The function returns a new
 * array and never touches the products it was given.
 */
export function catalogIndex(products: readonly Product[]): CatalogIndexEntry[] {
  const counts = new Map<string, number>();

  for (const product of products) {
    counts.set(product.category, (counts.get(product.category) ?? 0) + 1);
  }

  return Array.from(counts, ([category, count]) => ({ category, count }));
}
