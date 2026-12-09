import type { Product } from './contracts';
import { PRICE_CURRENCY } from './format-price';

const IN_STOCK = 'https://schema.org/InStock';
const OUT_OF_STOCK = 'https://schema.org/OutOfStock';

/** U+2028 and U+2029 terminate a line inside a JavaScript string but are legal inside JSON. */
const LINE_SEPARATOR = String.fromCharCode(0x2028);
const PARAGRAPH_SEPARATOR = String.fromCharCode(0x2029);

export interface StructuredDataContext {
  /** The product page's canonical URL. */
  readonly url: string;
  /** The product's absolute image URL, or `null` when it has no photo. */
  readonly imageUrl: string | null;
}

/**
 * Maps a public product to the schema.org `Product` document a crawler reads.
 *
 * Only the fields the public catalog already carries appear here — the same seven the API's
 * whitelist exposes. `price` is copied as the stored decimal string and is never computed, and
 * there is no rating or review data because the model stores none.
 *
 * Availability is binary by design: schema.org has no "low stock", so any positive count is
 * available and zero or below is out of stock, matching the zero boundary the stock rule uses.
 */
export function productStructuredData(
  product: Product,
  context: StructuredDataContext,
): Record<string, unknown> {
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    category: product.category,
    offers: {
      '@type': 'Offer',
      price: product.price,
      priceCurrency: PRICE_CURRENCY,
      availability: product.quantity > 0 ? IN_STOCK : OUT_OF_STOCK,
      url: context.url,
    },
  };

  if (product.description !== null) {
    data.description = product.description;
  }

  if (context.imageUrl !== null) {
    data.image = [context.imageUrl];
  }

  return data;
}

/**
 * Serializes structured data for a `<script type="application/ld+json">` element.
 *
 * `JSON.stringify` alone is not safe there: a stored description containing `</script>` would end
 * the element early and let the rest of the value be parsed as markup. Escaping the angle brackets
 * and the JavaScript line separators keeps the whole document inside one script payload while
 * remaining valid JSON.
 */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replaceAll(LINE_SEPARATOR, '\\u2028')
    .replaceAll(PARAGRAPH_SEPARATOR, '\\u2029');
}
