import type { AdminProduct } from './contracts';
import { describe, expect, it } from 'vitest';
import {
  BLANK_PRODUCT_FORM,
  PRICE_PATTERN,
  toCreatePayload,
  toUpdatePayload,
  valuesFromProduct,
  type ProductFormValues,
} from './product-form';

/**
 * The form's two decisions: what a price becomes, and whether anything changed.
 *
 * Both are asserted as properties rather than as a body someone read once — a price is still the
 * characters that were typed, and an untouched publication state is *absent* rather than equal.
 */

const STORED_PRODUCT: AdminProduct = {
  id: '2f1c9f60-0d2a-4a5b-9d0e-6c3b4a1e7f21',
  name: 'Cartaz A3',
  description: 'Impressão em papel couché 250g',
  price: '12.50',
  photoUrl: 'https://exemplo.com/cartaz.png',
  quantity: 5,
  category: 'Cartaz',
  published: true,
  createdAt: '2026-01-02T10:00:00.000Z',
  updatedAt: '2026-01-02T10:00:00.000Z',
};

/** A form whose values are the stored product's own, which is what makes "unchanged" meaningful. */
function storedForm(): ProductFormValues {
  return valuesFromProduct(STORED_PRODUCT);
}

describe('valuesFromProduct', () => {
  it('carries the price as the characters the API sent', () => {
    expect(valuesFromProduct(STORED_PRODUCT).price).toBe('12.50');
  });

  it('turns an absent description and photo into empty fields', () => {
    const values = valuesFromProduct({ ...STORED_PRODUCT, description: null, photoUrl: null });

    expect(values.description).toBe('');
    expect(values.photoUrl).toBe('');
  });

  it('turns the stored count into the field’s text', () => {
    expect(valuesFromProduct(STORED_PRODUCT).quantity).toBe('5');
  });

  it('carries the publication state, so the checkbox starts where the product is', () => {
    expect(valuesFromProduct(STORED_PRODUCT).published).toBe(true);
    expect(valuesFromProduct({ ...STORED_PRODUCT, published: false }).published).toBe(false);
  });
});

describe('toCreatePayload', () => {
  it('keeps the price as typed, so 12.50 does not become 12.5', () => {
    const payload = toCreatePayload({ ...BLANK_PRODUCT_FORM, price: '12.50' });

    expect(payload.price).toBe('12.50');
  });

  it('does not turn the price into a number', () => {
    // The point of design D9: the string is the input. A number here would round money.
    const payload = toCreatePayload({ ...BLANK_PRODUCT_FORM, price: '12.5' });

    expect(typeof payload.price).toBe('string');
    expect(payload.price).toBe('12.5');
  });

  it('trims the price it was given without otherwise touching it', () => {
    expect(toCreatePayload({ ...BLANK_PRODUCT_FORM, price: ' 12.50 ' }).price).toBe('12.50');
  });

  it('trims a name and a category', () => {
    const payload = toCreatePayload({
      ...BLANK_PRODUCT_FORM,
      name: '  Cartaz A3 ',
      category: ' Cartaz ',
    });

    expect(payload.name).toBe('Cartaz A3');
    expect(payload.category).toBe('Cartaz');
  });

  it('clears an empty description and photo to null', () => {
    const payload = toCreatePayload({ ...BLANK_PRODUCT_FORM, description: '', photoUrl: '' });

    expect(payload.description).toBeNull();
    expect(payload.photoUrl).toBeNull();
  });

  it('treats a description of nothing but spaces as empty', () => {
    expect(toCreatePayload({ ...BLANK_PRODUCT_FORM, description: '   ' }).description).toBeNull();
  });

  it('keeps a description that has content', () => {
    const payload = toCreatePayload({ ...BLANK_PRODUCT_FORM, description: ' Papel couché ' });

    expect(payload.description).toBe('Papel couché');
  });

  it('reads the count off the text field', () => {
    expect(toCreatePayload({ ...BLANK_PRODUCT_FORM, quantity: '12' }).quantity).toBe(12);
  });

  it('reads a padded count and a leading zero as the same count', () => {
    expect(toCreatePayload({ ...BLANK_PRODUCT_FORM, quantity: ' 05 ' }).quantity).toBe(5);
  });

  it('reads a fractional count as a whole one rather than as a fraction of a product', () => {
    expect(toCreatePayload({ ...BLANK_PRODUCT_FORM, quantity: '5.5' }).quantity).toBe(5);
  });

  it('accepts a count of zero, which is a real stock level', () => {
    expect(toCreatePayload({ ...BLANK_PRODUCT_FORM, quantity: '0' }).quantity).toBe(0);
  });

  it('answers a count of zero for text that is not a count at all', () => {
    // Unreachable from the form, whose field is `type="number"` and `required` — asserted because
    // a `NaN` here would serialize to `null` and be refused for the wrong reason.
    expect(toCreatePayload({ ...BLANK_PRODUCT_FORM, quantity: 'abc' }).quantity).toBe(0);
    expect(toCreatePayload({ ...BLANK_PRODUCT_FORM, quantity: '' }).quantity).toBe(0);
  });

  it('carries the publication state, including on creation', () => {
    expect(toCreatePayload({ ...BLANK_PRODUCT_FORM, published: true }).published).toBe(true);
    expect(toCreatePayload({ ...BLANK_PRODUCT_FORM, published: false }).published).toBe(false);
  });
});

describe('toUpdatePayload asks only for what changed', () => {
  it('leaves an untouched publication state out of the payload', () => {
    const changes = toUpdatePayload(storedForm(), storedForm());

    expect(changes).not.toHaveProperty('published');
  });

  it('leaves the publication state out when everything else changed', () => {
    // The case that matters: somebody edits a name on a published product and must not end up
    // unpublishing it by accident. The checkbox still says published, so the risk is not the value
    // being wrong but the key being sent at all.
    const values = { ...storedForm(), name: 'Cartaz A2' };
    const changes = toUpdatePayload(values, storedForm());

    expect(changes).toEqual({ name: 'Cartaz A2' });
  });

  it('sends nothing at all for a form nobody touched', () => {
    expect(toUpdatePayload(storedForm(), storedForm())).toEqual({});
  });

  it('sends only the publication state when only the checkbox was clicked', () => {
    const values = { ...storedForm(), published: false };

    expect(toUpdatePayload(values, storedForm())).toEqual({ published: false });
  });

  it('sends a field that changed and leaves the others out', () => {
    const values = { ...storedForm(), price: '19.90', category: 'Banner' };

    expect(toUpdatePayload(values, storedForm())).toEqual({ price: '19.90', category: 'Banner' });
  });

  it('clears a description by sending null rather than an empty string', () => {
    const values = { ...storedForm(), description: '' };

    expect(toUpdatePayload(values, storedForm())).toEqual({ description: null });
  });

  it('does not count a retyped description with a trailing space as a change', () => {
    // Both sides are normalized the same way before they are compared, which is what makes this
    // the empty payload rather than a write that stores the same text again.
    const values = { ...storedForm(), description: `${STORED_PRODUCT.description} ` };

    expect(toUpdatePayload(values, storedForm())).toEqual({});
  });

  it('does not count a count typed with a leading zero as a change', () => {
    const values = { ...storedForm(), quantity: '05' };

    expect(toUpdatePayload(values, storedForm())).toEqual({});
  });

  it('does not count a price retyped character for character as a change', () => {
    const values = { ...storedForm(), price: '12.50' };

    expect(toUpdatePayload(values, storedForm())).toEqual({});
  });

  it('counts a count of zero as a change from a stock of five', () => {
    const values = { ...storedForm(), quantity: '0' };

    expect(toUpdatePayload(values, storedForm())).toEqual({ quantity: 0 });
  });

  it('leaves an absent description out when an existing one is untouched', () => {
    const absent = { ...STORED_PRODUCT, description: null, photoUrl: null };

    expect(toUpdatePayload(valuesFromProduct(absent), valuesFromProduct(absent))).toEqual({});
  });

  it('offers a description to a product that has none', () => {
    const before = valuesFromProduct({ ...STORED_PRODUCT, description: null });
    const values = { ...before, description: 'Papel couché' };

    expect(toUpdatePayload(values, before)).toEqual({ description: 'Papel couché' });
  });

  it('does not mutate the values it was given', () => {
    const values = storedForm();
    const initial = storedForm();

    toUpdatePayload({ ...values, name: 'Outro' }, initial);

    expect(values).toEqual(storedForm());
    expect(initial).toEqual(storedForm());
  });
});

describe('PRICE_PATTERN is the rule the price field enforces', () => {
  const accepted = ['0', '12', '12.5', '12.50', '12345678.99'];
  const refused = ['12.555', '12,50', '123456789', '', 'abc', '.50', '-1', '12.'];

  it.each(accepted)('accepts %s, which the API accepts too', (price) => {
    expect(new RegExp(PRICE_PATTERN).test(price)).toBe(true);
  });

  it.each(refused)('refuses %s, which the API refuses too', (price) => {
    expect(new RegExp(PRICE_PATTERN).test(price)).toBe(false);
  });
});

describe('BLANK_PRODUCT_FORM', () => {
  it('starts unpublished, so nothing reaches the public catalog by accident', () => {
    expect(BLANK_PRODUCT_FORM.published).toBe(false);
  });

  it('starts with an empty name and category, which the API requires', () => {
    expect(BLANK_PRODUCT_FORM.name).toBe('');
    expect(BLANK_PRODUCT_FORM.category).toBe('');
  });

  it('starts a new product with no stock rather than an unreadable field', () => {
    expect(toCreatePayload(BLANK_PRODUCT_FORM).quantity).toBe(0);
  });
});
