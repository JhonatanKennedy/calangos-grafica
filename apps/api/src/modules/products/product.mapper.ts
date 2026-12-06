import type { AdminProduct, Product } from '../../contracts';
import type { Product as ProductRow } from '@prisma/client';

/**
 * Turns a stored row into the only shape the public surface is allowed to return.
 *
 * This is a whitelist, and it is written as one on purpose. The stored row carries `published`
 * and two timestamps that must never reach a visitor, and `CLAUDE.md` is explicit that the
 * answer to that is not a Prisma `select` — a `select` fails open, so the column someone adds
 * to the model next year appears in the public response unless every future edit remembers the
 * select exists. Here the direction is inverted: a new column is invisible to the public
 * surface until somebody adds it to this function, and `product.mapper.spec.ts` asserts the
 * returned key set, so that edit cannot happen by accident.
 *
 * `price` is a `Decimal` in the database and a string on the wire, because JSON has no decimal
 * type and a JavaScript number would round money. `.toFixed(2)` rather than `.toString()`
 * because Prisma renders the stored `12.50` as `"12.5"`: two clients comparing the value should
 * not disagree about it, and a spec scenario pins `"12.50"` character for character.
 */
export function toPublicProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: row.price.toFixed(2),
    photoUrl: row.photoUrl,
    quantity: row.quantity,
    category: row.category,
  };
}

/**
 * Turns a stored row into the shape the admin console reads.
 *
 * The same whitelist as above, and deliberately a *second* one rather than a spread of the first.
 * `{ ...toPublicProduct(row), published: … }` would be three characters shorter and would make the
 * public shape load-bearing for the admin one: a field the admin needs could only be added by
 * adding it to `Product`, which is exactly the drift the two types exist to prevent. Written out,
 * the ten fields the admin is allowed to see are enumerable in one place, and
 * `product.mapper.spec.ts` asserts both key sets — so a field that leaks from one surface to the
 * other fails a test rather than a review.
 *
 * `price` is the same decimal string the public surface gets, so an admin typing `12.50` and
 * saving it unchanged sees `12.50` come back. `published` and the timestamps are the whole reason
 * this function exists: they are on the row, they are not on `Product`, and only the admin may
 * read them.
 *
 * The timestamps cross as ISO 8601 strings rather than `Date`s, because that is what they will be
 * after `JSON.stringify` reaches them anyway. Converting here rather than letting the serializer
 * do it is what makes them `string` in `AdminProduct` instead of `Date | string`, which is the
 * difference between a component formatting a date and a component formatting a `Date` that is
 * sometimes a string.
 */
export function toAdminProduct(row: ProductRow): AdminProduct {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: row.price.toFixed(2),
    photoUrl: row.photoUrl,
    quantity: row.quantity,
    category: row.category,
    published: row.published,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
