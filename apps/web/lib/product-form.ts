import type { AdminProduct } from './contracts';
import type { CreateProductPayload, UpdateProductPayload } from './admin-products';

/**
 * What the product form holds, and what it turns into when submitted.
 *
 * Everything the form decides is here rather than inside the component, for the reason
 * `CLAUDE.md` gives: a rule written in JSX can only be tested by driving a browser, and this app
 * writes no browser tests. The two decisions worth having in a function of their own are the ones
 * that are easy to get subtly wrong — whether a field counts as changed, and what a price is
 * allowed to become on the way to the API.
 *
 * ## Why the values are strings
 *
 * The fields are the text the person typed, or the text the API sent, and neither is converted
 * until a payload is built. A stock count is the exception that proves the rule: `<input
 * type="number">` hands back a string anyway, so keeping it one means a half-typed `"1"` on the way
 * to `"12"` is representable rather than being parsed mid-keystroke.
 */

export interface ProductFormValues {
  name: string;
  description: string;
  photoUrl: string;
  price: string;
  quantity: string;
  category: string;
  published: boolean;
}

/**
 * The form a product starts from before anything has been typed.
 *
 * The stock count is `"0"` rather than empty: a product that has just been registered has none of
 * it yet is a real thing to record, and the field is `required`, so an empty one would only make
 * the person type a zero that this app already knows is the answer. The publication state starts
 * unpublished, which is also the API's default for a product that arrives without one — a draft
 * that is published deliberately is the ordering this console exists to make possible.
 */
export const BLANK_PRODUCT_FORM: ProductFormValues = {
  name: '',
  description: '',
  photoUrl: '',
  price: '',
  quantity: '0',
  category: '',
  published: false,
};

/**
 * The price as the API accepts it, and as the field enforces it in the browser (design D9).
 *
 * The API's DTO is the authority; this is the same rule stated once more where the person typing
 * can be stopped by it, with `required` alongside it, so a `12,50` never leaves the form. A drift
 * between the two is not silent — the API answers `400` and the form reports it.
 */
export const PRICE_PATTERN = '^\\d{1,8}(\\.\\d{1,2})?$';

/**
 * How much text each field accepts, as the API's contract bounds.
 *
 * Mirrored rather than imported, because the two apps are separate workspaces and the web app does
 * not depend on the API; stated once here, because four numbers written into the fields are four
 * numbers to change. They are not the API's rule restated as a second authority — the API's `400`
 * is the authority, and if these ever drift the browser is the half that is wrong, which is why
 * they are the bounds the browser only has to *agree* with to keep the form usable.
 */
export const MAX_NAME_LENGTH = 120;

export const MAX_DESCRIPTION_LENGTH = 2000;

export const MAX_PHOTO_URL_LENGTH = 500;

export const MAX_CATEGORY_LENGTH = 60;

/** The two words on the submit button, one per screen, so the buttons do not say the same thing. */
export const CREATE_SUBMIT_LABEL = 'Cadastrar';

export const SAVE_SUBMIT_LABEL = 'Salvar';

/**
 * What the button says while the request is in flight, for both screens: creating and saving are
 * both "sending this", and the person's question at that moment is whether their click landed.
 */
export const SUBMIT_PENDING_LABEL = 'Enviando…';

/**
 * The form's starting values for an existing product.
 *
 * The price is the characters the API sent, not a rendered one: `formatPrice` exists for reading a
 * price, and putting `R$ 12,50` in an editable field would hand the person back something the API
 * rejects. Nothing is normalised here either, because these values are what `toUpdatePayload`
 * compares against, and a normalisation that only happened on one side would make every field look
 * changed.
 */
export function valuesFromProduct(product: AdminProduct): ProductFormValues {
  return {
    name: product.name,
    description: product.description ?? '',
    photoUrl: product.photoUrl ?? '',
    price: product.price,
    quantity: String(product.quantity),
    category: product.category,
    published: product.published,
  };
}

/**
 * The body `POST /api/admin/products` receives.
 *
 * The price is trimmed and otherwise left alone — deliberately not `Number(price)`. Design D9 is
 * that a price crosses as the characters of a decimal, because `12.1` has no exact binary float
 * and a price that changes on the way to the database is worse than a refusal: `"12.50"` has to
 * arrive as `"12.50"` and not as `12.5`, which is the same number and not the same input.
 */
export function toCreatePayload(values: ProductFormValues): CreateProductPayload {
  return {
    name: values.name.trim(),
    description: blankToNull(values.description),
    photoUrl: blankToNull(values.photoUrl),
    price: values.price.trim(),
    quantity: parseQuantity(values.quantity),
    category: values.category.trim(),
    published: values.published,
  };
}

/**
 * The body `PATCH /api/admin/products/:id` receives: the fields that actually changed.
 *
 * This is what gives "nobody touched the publication state" an observable meaning. The route
 * leaves an absent field alone, so a product that was published stays published — whereas a
 * payload built from the checkbox alone would send the state it happened to be in, which for a
 * concurrent edit is a change nobody asked for.
 *
 * Both sides of the comparison are built by `toCreatePayload`, so the two are normalised the same
 * way before they are compared: retyping a description with a trailing space is not a change, and
 * clearing one is. An empty payload is a legitimate answer — submitting an untouched form asks the
 * API for nothing, and the API applies nothing.
 */
export function toUpdatePayload(
  values: ProductFormValues,
  initial: ProductFormValues,
): UpdateProductPayload {
  const next = toCreatePayload(values);
  const before = toCreatePayload(initial);
  const changes: UpdateProductPayload = {};

  if (next.name !== before.name) {
    changes.name = next.name;
  }

  if (next.description !== before.description) {
    changes.description = next.description;
  }

  if (next.photoUrl !== before.photoUrl) {
    changes.photoUrl = next.photoUrl;
  }

  if (next.price !== before.price) {
    changes.price = next.price;
  }

  if (next.quantity !== before.quantity) {
    changes.quantity = next.quantity;
  }

  if (next.category !== before.category) {
    changes.category = next.category;
  }

  if (next.published !== before.published) {
    changes.published = next.published;
  }

  return changes;
}

/**
 * An emptied field is `null` rather than `''`.
 *
 * The API's two nullable columns are cleared with `null`, so a product with no description is one
 * fact rather than two — `''` would be a description that renders as nothing, and the public card
 * would then have to check for both.
 */
function blankToNull(text: string): string | null {
  const trimmed = text.trim();

  return trimmed === '' ? null : trimmed;
}

/** What the stock count field answers when it holds something that is not a count. */
const QUANTITY_FALLBACK = 0;

/**
 * Reads the count out of the text field.
 *
 * `Number.parseInt` rather than `Number`, so `"5"` and `" 5"` are the same count and `"5.5"` is
 * `5` rather than a fractional number of products. Text that is not a number at all answers `0`:
 * the field carries `type="number" min="0" step="1"` and `required`, so the browser refuses to
 * submit such a value and this branch is unreachable from the form. It is `0` rather than `NaN`
 * because `0` is a count this database can hold — `NaN` would serialize to `null` and be refused
 * for a reason that has nothing to do with what went wrong.
 */
function parseQuantity(text: string): number {
  const quantity = Number.parseInt(text.trim(), 10);

  return Number.isNaN(quantity) ? QUANTITY_FALLBACK : quantity;
}
