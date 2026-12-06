/**
 * The wire contracts both sides speak.
 *
 * Duplicated in the other app's contracts file on purpose: this project keeps no shared package.
 * Keep the two copies identical — a field added here must be added there too.
 */

/** The only status the API's health route reports today. */
export type HealthStatus = 'ok';

/** Body returned by `GET /api/public/health`. */
export interface HealthResponse {
  readonly status: HealthStatus;
  readonly service: string;
}

/**
 * A product as the outside world sees it: a whitelist, not the shape of the stored row.
 * `published` and the timestamps are deliberately absent.
 */
export interface Product {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  /** A decimal string, e.g. `"12.50"`. Stored data — never computed. */
  readonly price: string;
  readonly photoUrl: string | null;
  /** A stock count, not a package size. */
  readonly quantity: number;
  readonly category: string;
}

/**
 * A product as the admin sees it: everything `Product` carries, plus the fields the public
 * surface withholds. Written out field by field so neither shape moves when the other does.
 */
export interface AdminProduct {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly price: string;
  readonly photoUrl: string | null;
  readonly quantity: number;
  readonly category: string;
  readonly published: boolean;
  /** ISO 8601, as it crosses the wire. */
  readonly createdAt: string;
  /** ISO 8601, as it crosses the wire. */
  readonly updatedAt: string;
}

/** The signed-in account, as `GET /api/admin/auth/me` reports it. */
export interface AdminSession {
  readonly username: string;
}
