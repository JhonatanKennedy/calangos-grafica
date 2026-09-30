import { describe, expect, it } from 'vitest';
import { stockLevel } from './product-status';

/**
 * One assertion per test, and the boundaries get their own: zero, the threshold, one above it,
 * and a negative. Those are the quantities at which the answer changes, and they are the ones a
 * later edit to the comparison is most likely to get wrong.
 */
describe('stockLevel', () => {
  it('reports out of stock at zero', () => {
    expect(stockLevel(0)).toBe('out');
  });

  it('reports out of stock below zero', () => {
    expect(stockLevel(-1)).toBe('out');
  });

  it('reports low stock at one, the first quantity that is in stock', () => {
    expect(stockLevel(1)).toBe('low');
  });

  it('reports low stock at the threshold boundary', () => {
    expect(stockLevel(5)).toBe('low');
  });

  it('reports in stock one above the threshold', () => {
    expect(stockLevel(6)).toBe('in');
  });

  it('reports in stock for a comfortably stocked product', () => {
    expect(stockLevel(120)).toBe('in');
  });
});
