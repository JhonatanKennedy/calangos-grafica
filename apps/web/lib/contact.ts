/**
 * The rules behind the contact hand-off: how the shop's channels are read, how a link to each is
 * built, and how the message a visitor sends is composed.
 *
 * Everything here is a pure function with no I/O, so the boundaries — a short phone number, an
 * `@` in the handle, the first and last selectable unit — are unit-tested directly rather than
 * through a rendered component.
 */

/** WhatsApp accepts international numbers in E.164's range: at most 15 digits, at least 10. */
const WHATSAPP_PATTERN = /^\d{10,15}$/;

/** Instagram's handle alphabet, which is narrower than a username in most other places. */
const INSTAGRAM_PATTERN = /^[A-Za-z0-9._]{1,30}$/;

/** One unit is the smallest order, and the value a product page starts on. */
export const INITIAL_QUANTITY = 1;

/**
 * What the floating WhatsApp button says when it is not carrying a product. A constant rather
 * than a function because there is nothing to compose — it is the same sentence every time.
 */
export const CONTACT_GREETING = 'Olá! Vim pelo catálogo da Calangos Gráfica.';

export type QuantityStep = 'increment' | 'decrement';

export interface PurchaseDetails {
  name: string;
  /** The unit price as already formatted for display, e.g. `"R$ 12,50"`. Never recomputed. */
  price: string;
  quantity: number;
}

/**
 * Reads `WHATSAPP_PHONE` as the digits `wa.me` expects.
 *
 * The configured value is written for a person — `+55 (11) 99999-9999` is easier to recognise
 * and to check than a bare run of digits — so formatting is stripped here, at the boundary,
 * and the rest of the app only ever sees digits. A value that is not a plausible international
 * number returns `null` rather than a link that would open the wrong conversation.
 */
export function parseWhatsAppNumber(raw: string | undefined): string | null {
  if (raw === undefined) {
    return null;
  }

  const digits = raw.replace(/\D/g, '');

  return WHATSAPP_PATTERN.test(digits) ? digits : null;
}

/**
 * Reads `INSTAGRAM_HANDLE`, accepting the `@` people naturally include when they copy it.
 *
 * The handle is returned without the `@` so URL construction needs no knowledge of how the
 * value was configured.
 */
export function normalizeInstagramHandle(raw: string | undefined): string | null {
  if (raw === undefined) {
    return null;
  }

  const handle = raw.trim().replace(/^@/, '');

  return INSTAGRAM_PATTERN.test(handle) ? handle : null;
}

/**
 * A prefilled WhatsApp conversation. `encodeURIComponent` is what makes the newlines and spaces
 * in the message survive the trip through a URL.
 */
export function whatsappUrl(number: string, message: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

/** Instagram cannot prefill a direct message, so this is a profile link and nothing more. */
export function instagramUrl(handle: string): string {
  return `https://instagram.com/${handle}`;
}

/**
 * The message the purchase action opens with.
 *
 * It states the product's stored unit price and the chosen quantity, and asks the shop to confirm
 * availability and total. It deliberately does not multiply them: `price` is stored data, and a
 * computed total would make this module a pricing engine the ERP has said it is not.
 */
export function purchaseMessage({ name, price, quantity }: PurchaseDetails): string {
  const unitLabel = quantity === 1 ? 'unidade' : 'unidades';

  return [
    'Olá! Quero comprar:',
    '',
    `${name} — ${price} cada`,
    `Quantidade: ${quantity} ${unitLabel}`,
    '',
    'Pode confirmar a disponibilidade e o total?',
  ].join('\n');
}

/** The out-of-stock action asks instead of ordering, so it carries no quantity or price. */
export function availabilityMessage(name: string): string {
  return `Olá! Gostaria de saber se o produto ${name} está disponível.`;
}

/**
 * Moves the chosen quantity by one step, stopping at one unit and at the stock count.
 *
 * A product with no units still clamps to one so a caller cannot produce zero by stepping down;
 * the product page does not render this control at all when nothing is in stock.
 */
export function clampQuantity(current: number, step: QuantityStep, stock: number): number {
  const limit = Math.max(INITIAL_QUANTITY, stock);

  if (step === 'increment') {
    return Math.min(current + 1, limit);
  }

  return Math.max(current - 1, INITIAL_QUANTITY);
}
