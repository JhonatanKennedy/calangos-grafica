import { describe, expect, it } from 'vitest';
import { productKeys } from './product-keys';

/**
 * The key factory, tested for the one property invalidation depends on: that every key sits under
 * `all`.
 *
 * TanStack Query matches an invalidation by prefix, so `invalidateQueries({ queryKey: productKeys.all })`
 * refreshes the list and every detail view only because their keys literally begin with the same
 * array. A key that stopped being built from its parent would still look right here and would
 * silently stop being invalidated, which is why the prefix is asserted rather than assumed.
 */

describe('productKeys', () => {
  it('builds every key under the prefix a mutation invalidates', () => {
    const keys = [
      productKeys.all,
      productKeys.list(),
      productKeys.detail('6f1d0d1e-3a4b-4c5d-8e9f-0a1b2c3d4e5f'),
    ];

    for (const key of keys) {
      expect(key.slice(0, productKeys.all.length)).toEqual([...productKeys.all]);
    }
  });

  it('gives the same key for the same request', () => {
    expect(productKeys.list()).toEqual(productKeys.list());
    expect(productKeys.detail('a')).toEqual(productKeys.detail('a'));
  });

  it('gives a different key for each identifier', () => {
    // Otherwise two products would share a cache entry and the second one opened would show the
    // first one's values.
    expect(productKeys.detail('a')).not.toEqual(productKeys.detail('b'));
  });

  it('does not confuse the list with a detail view', () => {
    expect(productKeys.list()).not.toEqual(productKeys.detail('list'));
  });
});
