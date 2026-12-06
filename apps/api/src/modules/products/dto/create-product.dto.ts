import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { MAX_CATEGORY_LENGTH } from './list-products-query.dto';

/**
 * The contract for registering a product: what a body must carry, and what it may.
 *
 * Required: `name`, `price`, `quantity`, `category`. Optional: `description`, `photoUrl`,
 * `published`. The split is the shop's, not the database's: `description` and `photoUrl` are
 * nullable columns because a product can genuinely have neither yet, while a product with no name
 * or no price is not a product.
 *
 * Every bound here is a *contract* bound rather than a storage one — Postgres would accept a
 * hundred-kilobyte name. They exist so that "how much can one request ask this server to store?"
 * has an answer, and so that a client sending a novel instead of a name is told which field is
 * wrong instead of being silently trimmed.
 */

/** The longest product name accepted, in characters. */
export const MAX_PRODUCT_NAME_LENGTH = 120;

/** The longest description accepted, in characters. Generous: descriptions are prose. */
export const MAX_DESCRIPTION_LENGTH = 2000;

/** The longest photo location accepted, in characters. */
export const MAX_PHOTO_URL_LENGTH = 500;

/**
 * The shape of a price, and the reason it is a string all the way through.
 *
 * `^\d{1,8}(\.\d{1,2})?$` is exactly what `Decimal(10, 2)` holds: eight integer digits and at
 * most two decimals. As a *string*, deliberately (design D9). A JSON number would have to survive
 * `12.1`, which is not representable as a binary float, and a price that changes on the way to the
 * database is worse than a validation message. The pattern is also what makes `"12,50"` a `400`
 * rather than a number that quietly became fifty cents.
 *
 * Exported because `UpdateProductDto` applies it too: two patterns would be two prices the API
 * accepts depending on the route.
 */
export const PRICE_PATTERN = /^\d{1,8}(\.\d{1,2})?$/;

/**
 * Rejects `null` while still allowing the field to be absent — the difference between "leave this
 * alone" and "set this to nothing", for a field that cannot *be* nothing.
 *
 * `@IsOptional()` alone treats `null` as absent and skips every validator, so `{"name": null}` on a
 * `PATCH` would reach Prisma as `name: null` and fail there as a `500`. `@ValidateIf` skips only on
 * `undefined`, so an explicit `null` still meets `@IsString()` and is refused at the edge, where
 * every other contract violation is refused.
 *
 * Applies to the fields the database requires — the ones that may be *omitted* from a body but may
 * never be *null* in a row.
 */
export const isAbsent = (_object: unknown, value: unknown): boolean => value !== undefined;

export class CreateProductDto {
  @IsString()
  @Length(1, MAX_PRODUCT_NAME_LENGTH)
  name!: string;

  /** Absent and `null` are the same thing here: a product with no description yet. */
  @IsOptional()
  @IsString()
  @MaxLength(MAX_DESCRIPTION_LENGTH)
  description?: string | null;

  @IsString()
  @Matches(PRICE_PATTERN, {
    message: 'price must be a decimal figure with at most two fraction digits, such as "12.50"',
  })
  price!: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_PHOTO_URL_LENGTH)
  photoUrl?: string | null;

  /** A stock count, so it is whole and it is never negative — `0` is a real value. */
  @IsInt()
  @Min(0)
  quantity!: number;

  @IsString()
  @Length(1, MAX_CATEGORY_LENGTH)
  category!: string;

  /**
   * Whether visitors may see it. Absent means unpublished, which is the service's default rather
   * than this field's (`false` here would be indistinguishable from an explicit `false`, and the
   * difference between "not asked" and "asked for private" is the kind of thing the publication
   * transition should be able to tell apart).
   */
  @IsOptional()
  @IsBoolean()
  published?: boolean;
}
