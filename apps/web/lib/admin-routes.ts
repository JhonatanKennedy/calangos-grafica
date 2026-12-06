/**
 * The console's own addresses.
 *
 * Named here because more than one screen has to point at them — the sign-in form navigates to the
 * list, the form navigates back to it, the list links to the form — and a path typed into three
 * components is three chances for one of them to be wrong. The console's routes are pt-BR, like
 * every other address a person can see, while the API's paths stay English
 * (`lib/admin-products.ts`).
 *
 * These are *pages* rather than API endpoints: they are what `next/link` and `useRouter` address,
 * and they are in the same Next app as the pages that answer them.
 */

/** The console's home, which is the product list. */
export const ADMIN_PRODUCTS_ROUTE = '/admin';

/** Where a product is registered. */
export const ADMIN_NEW_PRODUCT_ROUTE = '/admin/produtos/novo';

/** Where somebody signs in. */
export const ADMIN_SIGN_IN_ROUTE = '/admin/login';

/**
 * Where one product is changed.
 *
 * The identifier is encoded on the way in rather than interpolated raw. Every identifier this app
 * has seen is a UUID, which needs no encoding, so this is one call guarding against the case where
 * that stops being true — an identifier containing `/` would otherwise address a page that does not
 * exist, and the link would look correct while going somewhere else.
 */
export function adminProductEditRoute(id: string): string {
  return `/admin/produtos/${encodeURIComponent(id)}`;
}
