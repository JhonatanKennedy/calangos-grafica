export type StockLevel = 'out' | 'low' | 'in';

/**
 * The quantity at or below which a product is called low rather than comfortable.
 *
 * Named rather than written inline because it is the boundary two other things depend on: the
 * spec tests around it, and the badge's appearance changes at it.
 */
const LOW_STOCK_THRESHOLD = 5;

/**
 * Reads a stock count as something a component can render.
 *
 * A pure function, not a branch inside `ProductPlate`, because the rule is not the plate's: the
 * admin panel will need the same three levels, and a component that decides availability can
 * only ever be used in the one context where that decision is right.
 *
 * Zero or below is out of stock — a negative count is a stock-take error rather than a product
 * that is somehow more available than one at zero.
 */
export function stockLevel(quantity: number): StockLevel {
  if (quantity <= 0) {
    return 'out';
  }

  return quantity <= LOW_STOCK_THRESHOLD ? 'low' : 'in';
}
