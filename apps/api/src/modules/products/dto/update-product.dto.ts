import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  isAbsent,
  MAX_DESCRIPTION_LENGTH,
  MAX_PHOTO_URL_LENGTH,
  MAX_PRODUCT_NAME_LENGTH,
  PRICE_PATTERN,
} from './create-product.dto';
import { MAX_CATEGORY_LENGTH } from './list-products-query.dto';

/**
 * The contract for changing a product: the same fields as `CreateProductDto`, every one of them
 * allowed to be missing.
 *
 * Written out rather than derived. `@nestjs/mapped-types` provides `PartialType` for exactly this,
 * and it is not in the approved dependency table (design D8) — so the cost of adding a product
 * field is that it gets described twice, and that cost is accepted rather than paid for with a
 * package. The bounds and the price pattern are *imported* from the create DTO however, so the two
 * can only disagree about which fields exist, never about what a valid value is.
 *
 * ## Absent is not empty
 *
 * The whole contract of this route is "apply the fields present, leave the fields absent alone", so
 * the DTO has to be able to tell those apart — and that is what makes the validators here less
 * uniform than they look.
 *
 * - `name`, `price`, `quantity`, `category` and `published` use `@ValidateIf(isAbsent)`: they may be
 *   left out, but a body that sets them to `null` is refused rather than passed to the database to
 *   fail there as a `500`. These are the fields a row cannot hold as nothing.
 * - `description` and `photoUrl` use `@IsOptional()`: they are nullable columns, so `null` is a
 *   value a caller may legitimately send and it means "clear this". Omitting them still means
 *   "leave it as it is", which is why the service checks for their presence rather than for
 *   falsiness.
 *
 * No field is given a default. A default would be indistinguishable from a value the caller sent,
 * and this route's entire job is to apply what the caller asked for.
 */
export class UpdateProductDto {
  @ValidateIf(isAbsent)
  @IsString()
  @Length(1, MAX_PRODUCT_NAME_LENGTH)
  name?: string;

  @ValidateIf(isAbsent)
  @IsString()
  @Matches(PRICE_PATTERN, {
    message: 'price must be a decimal figure with at most two fraction digits, such as "12.50"',
  })
  price?: string;

  @ValidateIf(isAbsent)
  @IsInt()
  @Min(0)
  quantity?: number;

  @ValidateIf(isAbsent)
  @IsString()
  @Length(1, MAX_CATEGORY_LENGTH)
  category?: string;

  /**
   * The publication state, carried as a field but applied as a transition.
   *
   * `product-management` requires the state change to be owned by the service rather than written
   * straight through by the controller, so this field is deliberately the same shape as the others
   * here while the service treats it differently: turning it on or off is a transition with a rule
   * behind it, not an assignment.
   */
  @ValidateIf(isAbsent)
  @IsBoolean()
  published?: boolean;

  /** `null` clears the description; absent leaves it. */
  @IsOptional()
  @IsString()
  @MaxLength(MAX_DESCRIPTION_LENGTH)
  description?: string | null;

  /** `null` clears the photo; absent leaves it. */
  @IsOptional()
  @IsString()
  @MaxLength(MAX_PHOTO_URL_LENGTH)
  photoUrl?: string | null;
}
