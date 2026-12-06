/**
 * Every query key the console uses for products, in one place.
 *
 * The rule this file exists for is that a key is written once: a component that wheeled its own
 * `['products']` literal would look identical to a reader and would silently not be the key a
 * mutation invalidates, so the list would keep showing a product that was just deleted.
 *
 * ## Why `list` and `detail` are built from `all`
 *
 * TanStack Query invalidates by *prefix*, so `productKeys.all` matches both of the keys below it.
 * That is the point: every mutation invalidates `all` rather than a single list key, so the list
 * and any open detail view both refresh. Building each key by spreading its parent makes that
 * prefix relationship a property of the code rather than something a later edit has to remember —
 * a key written as its own literal would stop being invalidated the moment the parent changed.
 */

export const productKeys = {
  /** The prefix every product query hangs from, and what a mutation invalidates. */
  all: ['products'] as const,

  /** The console's list. No filters: the console lists every product (design D12). */
  list: () => [...productKeys.all, 'list'] as const,

  /** One product, by the identifier the update and delete routes also take. */
  detail: (id: string) => [...productKeys.all, 'detail', id] as const,
};
