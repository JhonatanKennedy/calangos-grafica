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
