import { describe, expect, it } from 'vitest';
import { ADMIN_NEW_PRODUCT_ROUTE, adminProductEditRoute } from './admin-routes';

/**
 * The console's addresses, asserted because a broken one is a link that looks right and goes
 * nowhere — the failure mode of a typo in a path is a 404 a person sees, not a build error.
 */

describe('adminProductEditRoute', () => {
  it('addresses the edit page for an identifier', () => {
    expect(adminProductEditRoute('2f1c9f60-0d2a-4a5b-9d0e-6c3b4a1e7f21')).toBe(
      '/admin/produtos/2f1c9f60-0d2a-4a5b-9d0e-6c3b4a1e7f21',
    );
  });

  it('keeps an identifier containing a slash inside one path segment', () => {
    // An identifier is not a path, so it must not be able to add one.
    expect(adminProductEditRoute('a/b')).toBe('/admin/produtos/a%2Fb');
  });

  it('lives under the console’s own prefix, so the console never leaks into the public tree', () => {
    expect(ADMIN_NEW_PRODUCT_ROUTE.startsWith('/admin/')).toBe(true);
    expect(adminProductEditRoute('a').startsWith('/admin/')).toBe(true);
  });
});
