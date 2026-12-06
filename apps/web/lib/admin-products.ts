import type { AdminProduct } from './contracts';

/**
 * The admin product routes, and the parser that turns their answers into `AdminProduct`.
 *
 * Two things live here for the same reason `product-catalog`'s equivalents live in `catalog.ts`:
 *
 * - **The paths are relative**, so they travel Next's `/api/:path*` rewrite like every other
 *   request. The API's origin appears in no source file but `next.config.ts`.
 * - **A response body is a boundary.** `JSON.parse` is typed `any` and the admin payload's shape is
 *   a claim rather than a fact until it has been checked, so it is narrowed field by field here
 *   rather than asserted with `as`. A field the API starts sending but this app has never heard of
 *   is dropped; a field it stops sending is an error at the edge rather than an `undefined` that
 *   renders as an empty cell.
 *
 * This parser names ten fields, where the catalog's names seven. The three extra are the ones the
 * `product-management` spec keeps off the public surface, and they are named here for exactly that
 * reason: if the admin parser were ever pointed at a public response, it would fail rather than
 * quietly produce a product that claims to be published.
 */

export const ADMIN_PRODUCTS_PATH = '/api/admin/products';

export function adminProductPath(id: string): string {
  return `${ADMIN_PRODUCTS_PATH}/${id}`;
}

/**
 * What `POST /api/admin/products` accepts.
 *
 * A description of the API's `CreateProductDto` rather than a copy of it: the DTO is a class with
 * decorators and lives in the API, and a second declaration of the same rules would be a second
 * thing to keep in step. This one says what the console *sends*, and the API's validation remains
 * the authority — so a drift between them surfaces as a `400` with the field named, which is the
 * failure the form already has to report.
 *
 * `price` is a string here for the same reason it is a string on the wire (design D9): the form
 * keeps the characters the person typed, and converting them to a number would round money.
 */
export interface CreateProductPayload {
  name: string;
  price: string;
  quantity: number;
  category: string;
  description: string | null;
  photoUrl: string | null;
  published?: boolean;
}

/**
 * What `PATCH /api/admin/products/:id` accepts: the same fields, every one of them optional.
 *
 * Optional is the whole contract of the route rather than a convenience — a field that is absent
 * is left as it was, which is what lets the edit form send the fields that changed and nothing
 * else. `description` and `photoUrl` accept `null`, which is how each of them is cleared.
 */
export type UpdateProductPayload = Partial<CreateProductPayload>;

/** A JSON object, and not an array: `typeof null === 'object'`, hence the second check. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireString(value: unknown, field: string): string {
  if (typeof value !== 'string') {
    throw new Error(`The admin API answered with a ${field} that is not a string.`);
  }

  return value;
}

function requireNullableString(value: unknown, field: string): string | null {
  if (value === null) {
    return null;
  }

  if (typeof value !== 'string') {
    throw new Error(`The admin API answered with a ${field} that is neither a string nor null.`);
  }

  return value;
}

function requireNumber(value: unknown, field: string): number {
  if (typeof value !== 'number') {
    throw new Error(`The admin API answered with a ${field} that is not a number.`);
  }

  return value;
}

function requireBoolean(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') {
    throw new Error(`The admin API answered with a ${field} that is not a boolean.`);
  }

  return value;
}

export function parseAdminProduct(value: unknown): AdminProduct {
  if (!isRecord(value)) {
    throw new Error('The admin API did not answer with a product object.');
  }

  return {
    id: requireString(value.id, 'id'),
    name: requireString(value.name, 'name'),
    description: requireNullableString(value.description, 'description'),
    price: requireString(value.price, 'price'),
    photoUrl: requireNullableString(value.photoUrl, 'photoUrl'),
    quantity: requireNumber(value.quantity, 'quantity'),
    category: requireString(value.category, 'category'),
    published: requireBoolean(value.published, 'published'),
    createdAt: requireString(value.createdAt, 'createdAt'),
    updatedAt: requireString(value.updatedAt, 'updatedAt'),
  };
}

export function parseAdminProductList(value: unknown): AdminProduct[] {
  if (!Array.isArray(value)) {
    throw new Error('The admin API did not answer with a list.');
  }

  return value.map((entry) => parseAdminProduct(entry));
}
