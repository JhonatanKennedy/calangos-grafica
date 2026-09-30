/**
 * Types shared by the API and the web app.
 *
 * This package exists so that a domain type cannot be declared twice and drift apart. It has
 * no runtime dependencies and holds no behaviour — if a type here ever needs logic, that
 * logic belongs in the app that owns it.
 */

/** The only status the API's health route reports today. */
export type HealthStatus = 'ok';

/** Body returned by `GET /api/public/health`. */
export interface HealthResponse {
  readonly status: HealthStatus;
  readonly service: string;
}

/**
 * A product as the outside world sees it.
 *
 * This is a whitelist, not the shape of the stored row. The API maps its database rows onto
 * exactly these seven fields, so a column added to the model later cannot reach the public
 * surface by default — the mapping function has to be edited to let it through. `published`
 * and the timestamps are deliberately absent: the public surface only ever returns published
 * products, so it has nothing to say about either.
 */
export interface Product {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  /**
   * A decimal string, e.g. `"12.50"`. JSON has no decimal type and a JavaScript number would
   * round money, so the value crosses the wire as characters. It is stored data — never
   * computed, discounted or derived.
   */
  readonly price: string;
  readonly photoUrl: string | null;
  /** A stock count, not a package size. */
  readonly quantity: number;
  /** A free-text label. The catalog can be filtered by it. */
  readonly category: string;
}
