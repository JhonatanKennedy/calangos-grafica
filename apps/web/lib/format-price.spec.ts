import { describe, expect, it } from 'vitest';
import { formatPrice } from './format-price';

/**
 * The assertions are on the parts that carry meaning — the currency marker and the digits — and
 * not on the exact literal, because `Intl` separates them with a non-breaking space that is
 * invisible in a diff and would make an unrelated ICU change look like a bug here.
 */
describe('formatPrice', () => {
  it('marks the value as Brazilian reais', () => {
    expect(formatPrice('12.50')).toMatch(/^R\$/);
  });

  it('uses a comma for the decimal separator, with two places', () => {
    expect(formatPrice('12.50')).toContain('12,50');
  });

  it('renders the same value from a decimal string with one place', () => {
    expect(formatPrice('12.5')).toBe(formatPrice('12.50'));
  });

  it('renders a whole value with two decimal places', () => {
    expect(formatPrice('89.00')).toContain('89,00');
  });

  it('renders zero rather than an empty string', () => {
    expect(formatPrice('0.00')).toContain('0,00');
  });

  it('groups thousands the way pt-BR does', () => {
    expect(formatPrice('1234.50')).toContain('1.234,50');
  });
});
