/**
 * The currency prices are shown in. The UI language is pt-BR, so this follows from it; it is a
 * constant in one pure function with its own test precisely so that changing it touches one
 * place rather than every component that renders a price.
 */
export const PRICE_CURRENCY = 'BRL';

const LOCALE = 'pt-BR';

/**
 * Turns the API's decimal string into a currency string for display.
 *
 * The API sends `"12.50"` — characters, because JSON has no decimal type and a number would
 * round money. `Number` parses it back here, which is lossless for a two-decimal value at this
 * magnitude and is what `Intl` needs; the important thing is that the arithmetic-free value is
 * what crossed the wire, and that the formatting happens once, near the display, rather than at
 * every place a price is mentioned.
 *
 * `Number('12.5')` and `Number('12.50')` are the same value, so both render identically — the
 * formatting does not depend on how many decimals the API happened to send.
 */
export function formatPrice(price: string): string {
  return new Intl.NumberFormat(LOCALE, { style: 'currency', currency: PRICE_CURRENCY }).format(
    Number(price),
  );
}
