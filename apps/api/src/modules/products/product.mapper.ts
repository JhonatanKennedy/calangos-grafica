import type { Product } from '@calangos/shared';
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
