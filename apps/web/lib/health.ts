import type { HealthResponse } from '@calangos/shared';

/**
 * The path is relative on purpose. The browser and the server both address the health route
 * through Next's `/api/:path*` rewrite, so there is exactly one URL shape for it in this app and
 * the API's own origin appears in no source file but `next.config.ts`.
 */
export const HEALTH_PATH = '/api/public/health';

const OK_STATUS = 'ok';

/**
 * Narrows an untrusted JSON body to `HealthResponse`.
 *
 * A response body is a boundary, and `response.json()` is typed `any`, so it is treated as
 * `unknown` and checked here rather than asserted with `as`. That keeps a malformed or
 * unexpected payload an explicit thrown error instead of a property access that silently
 * produces `undefined` further down.
 */
export function parseHealthResponse(value: unknown): HealthResponse {
  if (typeof value !== 'object' || value === null) {
    throw new Error('The health route did not answer with an object.');
  }

  const { status, service } = value as Record<string, unknown>;

  if (status !== OK_STATUS) {
    throw new Error(`The health route answered with an unexpected status: ${String(status)}.`);
  }

  if (typeof service !== 'string') {
    throw new Error('The health route answered without a service name.');
  }

  return { status, service };
}
