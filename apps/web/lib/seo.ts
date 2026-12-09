import type { Product } from './contracts';

/** The shop's name, as every title and structured-data document refers to it. */
export const SITE_NAME = 'Calangos Gráfica';

/** The catalog home's own title; the root layout's template appends the site name. */
export const HOME_TITLE = 'Catálogo de produtos';

/** The catalog home's description, reused as the site-wide default. */
export const HOME_DESCRIPTION =
  'Catálogo de produtos da Calangos Gráfica: cartazes, banners, cartões e adesivos com preço e disponibilidade. Fale com a gráfica pelo WhatsApp.';

/** The full home title, for Open Graph values and pages that bypass the title template. */
export const SITE_TITLE = `${HOME_TITLE} — ${SITE_NAME}`;

/**
 * The length search engines usually display before truncating a description. Kept short enough
 * that a product's own sentence survives on a results page.
 */
const DESCRIPTION_LIMIT = 160;

/**
 * A boundary earlier than this in the text would cut most of the description off, so a line with
 * no space after it is cut at the limit instead of at the first word break.
 */
const MIN_WORD_BREAK = 96;

const ELLIPSIS = '…';

function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Normalizes stored prose into a meta description.
 *
 * Product descriptions are admin-entered and may be long or contain newlines. The value is
 * collapsed, then cut at a word boundary near the limit so the sentence does not end mid-word;
 * when there is no usable boundary, the cut is hard rather than shrinking to a stub. An empty or
 * whitespace-only description uses the fallback, because an empty `<meta name="description">` is
 * worse than a composed one.
 */
export function metaDescription(text: string | null, fallback: string): string {
  const normalized = collapseWhitespace(text ?? '');

  if (normalized === '') {
    return fallback;
  }

  if (normalized.length <= DESCRIPTION_LIMIT) {
    return normalized;
  }

  const clipped = normalized.slice(0, DESCRIPTION_LIMIT);
  const lastSpace = clipped.lastIndexOf(' ');
  const end = lastSpace >= MIN_WORD_BREAK ? lastSpace : DESCRIPTION_LIMIT;

  return `${clipped.slice(0, end).trimEnd()}${ELLIPSIS}`;
}

/**
 * A product's meta description: its own description when it has one, otherwise a sentence that
 * still tells a search result what the page is about.
 */
export function productDescription(product: Product): string {
  return metaDescription(
    product.description,
    `${product.name} — ${product.category} na ${SITE_NAME}.`,
  );
}
