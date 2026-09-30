import type { Product } from '@calangos/shared';

/**
 * The catalog's two paths, relative on purpose: the browser and the server both address them
 * through Next's `/api/:path*` rewrite, so the API's own origin appears in no source file but
 * `next.config.ts`.
 */
export const CATALOG_PATH = '/api/public/products';

export function productPath(id: string): string {
  return `${CATALOG_PATH}/${id}`;
}

const MALFORMED_IDENTIFIER = 400;
const NOT_FOUND = 404;

/**
 * The two answers that mean *there is no product at this address*, and the only two the page may
 * read that way.
 *
 * The `400` counts because the identifier in the path is this route's single input: the API's
 * `ParseUUIDPipe` rejects it before any lookup runs, so there is no other way to earn one. A query
 * parameter whose validation could also fail would break that reading, and this list would then
 * have to be revisited rather than trusted.
 *
 * Everything else is a fault. A `5xx`, an unreachable API, a body that does not parse — none of
 * those is an empty catalog, and answering `404` to one buries an outage behind a plausible page.
 */
const NO_PRODUCT_STATUSES: readonly number[] = [MALFORMED_IDENTIFIER, NOT_FOUND];

/** A JSON object, and not an array: `typeof null === 'object'`, hence the second check. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireString(value: unknown, field: string): string {
  if (typeof value !== 'string') {
    throw new Error(`The catalog answered with a ${field} that is not a string.`);
  }

  return value;
}

function requireNullableString(value: unknown, field: string): string | null {
  if (value === null) {
    return null;
  }

  if (typeof value !== 'string') {
    throw new Error(`The catalog answered with a ${field} that is neither a string nor null.`);
  }

  return value;
}

function requireNumber(value: unknown, field: string): number {
  if (typeof value !== 'number') {
    throw new Error(`The catalog answered with a ${field} that is not a number.`);
  }

  return value;
}

/**
 * Narrows an untrusted JSON body to `Product`.
 *
 * A response body is a boundary and `response.json()` is typed `any`, so it is treated as
 * `unknown` and checked here rather than asserted with `as`. Every field is named on the way in,
 * which is the read-side counterpart of the API's whitelist: a field the API starts sending but
 * this app has never heard of is dropped, and a field it stops sending is an error here rather
 * than an `undefined` rendered into the page.
 */
export function parseProduct(value: unknown): Product {
  if (!isRecord(value)) {
    throw new Error('The catalog did not answer with a product object.');
  }

  return {
    id: requireString(value.id, 'id'),
    name: requireString(value.name, 'name'),
    description: requireNullableString(value.description, 'description'),
    price: requireString(value.price, 'price'),
    photoUrl: requireNullableString(value.photoUrl, 'photoUrl'),
    quantity: requireNumber(value.quantity, 'quantity'),
    category: requireString(value.category, 'category'),
  };
}

export function parseProductList(value: unknown): Product[] {
  if (!Array.isArray(value)) {
    throw new Error('The catalog did not answer with a list.');
  }

  return value.map((entry) => parseProduct(entry));
}

/**
 * The catalog as the server sees it. The origin is a parameter rather than something read in
 * here, so that this module stays free of `next/headers` and its parsers and fetchers stay
 * ordinary functions a unit test can call.
 */
export async function fetchCatalog(origin: string): Promise<Product[]> {
  const response = await fetch(`${origin}${CATALOG_PATH}`, { cache: 'no-store' });

  if (!response.ok) {
    throw new Error(`The catalog answered ${response.status}.`);
  }

  return parseProductList(await response.json());
}

/**
 * Resolves to `null` when the API says there is no product at this address, rather than throwing.
 *
 * That is both of the API's rejections — `404` for an identifier belonging to no published product,
 * `400` for one that cannot be an identifier at all — because a visitor opening either address
 * wants the same thing, and the page turns both into Next's `notFound()`. Which of the two it was
 * is the API's business: the page cannot show the difference, and should not pretend to.
 *
 * Everything else is a fault and stays an exception, because a catalog that renders a not-found
 * page while the API is down is harder to notice than one that fails.
 */
export async function fetchProduct(origin: string, id: string): Promise<Product | null> {
  const response = await fetch(`${origin}${productPath(id)}`, { cache: 'no-store' });

  if (NO_PRODUCT_STATUSES.includes(response.status)) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`The product route answered ${response.status}.`);
  }

  return parseProduct(await response.json());
}
