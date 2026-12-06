import type { User } from '@prisma/client';

/**
 * The little of Express's request and response this module touches, described structurally.
 *
 * `@types/express` is not in the approved dependency table, and it would be a strange entry to
 * add: it is an ambient type package whose whole content is a description of a library this
 * module uses two fields of. Writing those two fields down instead is not a workaround — it is
 * the same choice `product.mapper.ts` makes when it maps onto a whitelist rather than trusting a
 * `select`, and it has the same effect: what this module depends on is visible in one place
 * rather than implied by a package's version.
 *
 * It also means a reader can see the guard does not read a body, a query string or a session
 * store, without opening the type definitions of a framework to check.
 */

/**
 * The prefix the guard protects and the prefix the session cookie is scoped to.
 *
 * One constant because those two are the same boundary and must not drift: the cookie is scoped
 * to exactly the surface it authenticates, which is what keeps it from being sent to `/api/public`
 * at all. `/api` is the global prefix `bootstrap.ts` sets; `admin` is the boundary `CLAUDE.md`
 * names.
 */
export const ADMIN_ROUTE_PREFIX = '/api/admin';

/** What the guard reads off an incoming request. */
export interface GuardedRequest {
  readonly method: string;
  /**
   * The request path, with the query string already removed — Express computes this before any
   * guard runs. It includes the `api` global prefix, which is what lets the guard recognise the
   * admin surface at all.
   */
  readonly path: string;
  readonly headers: {
    /** The raw `Cookie` header. Parsed by `readCookie`, not by any middleware. */
    readonly cookie?: string;
  };
  /**
   * The account a verified session belongs to, put here by the guard.
   *
   * A handout rather than a lookup: the guard has already loaded this row to compare its
   * `tokenVersion`, so a handler that needs to know who is asking reads it from the request
   * instead of verifying the same token a second time. It is absent on the one route that runs
   * without a session, and on the public surface — which is why `CurrentAccount` is only used
   * where the guard is known to have run.
   */
  account?: User;
}

/** What the sign-in route writes back. */
export interface CookieWriter {
  cookie(name: string, value: string, options: SessionCookieOptions): unknown;
}

/**
 * The attributes `CLAUDE.md` fixes for the session cookie.
 *
 * The three flags are literal `true` rather than `boolean`, which is the point of describing
 * this here instead of accepting Express's own options type: a value that is merely *allowed* to
 * be `true` can be passed as `false`, and the one thing this cookie may not be is script-readable
 * or sent over a plain connection to a non-local host. The type refuses that edit rather than
 * leaving it to a reviewer to notice.
 *
 * `maxAge` is milliseconds, matching Express. It is derived from the same configured lifetime the
 * token is signed with, so the cookie and the token expire together rather than the cookie
 * outliving a session the server has already stopped accepting.
 */
export interface SessionCookieOptions {
  readonly httpOnly: true;
  readonly secure: true;
  readonly sameSite: 'lax';
  readonly path: string;
  readonly maxAge: number;
}
