import { IsOptional, IsString, Length } from 'class-validator';

/**
 * The longest category the catalog will accept, in characters. Categories are free text, so the
 * only thing this bound rules out is a query string used as a payload.
 */
export const MAX_CATEGORY_LENGTH = 60;

/**
 * The catalog's only input. It exists so that the controller stays HTTP-shaped and the service
 * can trust what it is handed: `@Length(1, …)` is what makes "an empty category" impossible to
 * reach the service, rather than a check the service would have to repeat.
 */
export class ListProductsQueryDto {
  @IsOptional()
  @IsString()
  @Length(1, MAX_CATEGORY_LENGTH)
  category?: string;
}
