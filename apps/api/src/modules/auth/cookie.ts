import { ADMIN_ROUTE_PREFIX, type SessionCookieOptions } from './http';

/**
 * The session cookie's name, fixed by `CLAUDE.md`:
 *
 * ```
 * Set-Cookie: token=<jwt>; HttpOnly; Secure; SameSite=Lax; Path=/api/admin
 * ```
 *
 * Named once because three places have to agree on it — the controller that sets it, the guard
 * that reads it, and the integration test that asserts its attributes — and a typo in any one of
 * them produces a signed-out admin with no error anywhere.
 */
export const SESSION_COOKIE_NAME = 'token';

/**
 * The cookie's `Path`, and therefore the whole reason it is never seen by a public route.
 *
 * Derived from `ADMIN_ROUTE_PREFIX` rather than written out again, because these two are the same
 * boundary: the cookie is scoped to exactly the surface it authenticates. Two literals that
 * happened to match would be two things to keep in step, and the failure if they drifted is
 * silent — a session cookie travelling to `/api/public` looks like nothing at all until somebody
 * reads a request log.
 */
export const SESSION_COOKIE_PATH = ADMIN_ROUTE_PREFIX;

/** Milliseconds in a second, named so the conversion below does not read as a magic number. */
const MILLISECONDS_PER_SECOND = 1000;

/**
 * The attributes to set the session cookie with, given the configured token lifetime.
 *
 * A function rather than a constant so the cookie's `maxAge` and the token's `expiresIn` come
 * from one number. A cookie that outlived its token would leave the browser sending a credential
 * the server has already stopped accepting, which presents as a console that looks signed in and
 * answers `401` to everything.
 *
 * `secure` is `true` unconditionally, including in local development. Browsers treat `localhost`
 * as a trustworthy origin, so it works there; anything else on plain HTTP will not hold the
 * cookie, which is the correct outcome rather than a bug to work around.
 */
export function sessionCookieOptions(sessionTtlSeconds: number): SessionCookieOptions {
  return {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: SESSION_COOKIE_PATH,
    maxAge: sessionTtlSeconds * MILLISECONDS_PER_SECOND,
  };
}

/**
 * Reads one cookie's value out of a `Cookie` header.
 *
 * Express can set a cookie with no middleware — `res.cookie()` is part of its response API — but
 * *reading* one normally means installing `cookie-parser`, which populates `req.cookies`. That
 * package is not in the approved dependency list, and the work it would do here is the twenty
 * lines below. A dependency for this is exactly the "it made this one thing easier" that
 * `CLAUDE.md` refuses.
 *
 * Being a plain function over a string rather than a middleware is the other half of the trade:
 * it can be tested against every malformed header worth worrying about without constructing a
 * request object, which is the part of a guard that is otherwise awkward to reach.
 *
 * - `null` means the cookie is **absent**. An empty string means it is present with no value,
 *   which is a different thing and is left for the caller to judge — nothing here has an opinion
 *   about what makes a session valid.
 * - The name is matched through the whole `name=` prefix, so `xtoken=…` is not a match for
 *   `token`.
 * - Only the *first* `=` separates name from value, so a value may contain `=` — which
 *   base64-padded tokens do.
 */
export function readCookie(header: string | undefined, name: string): string | null {
  if (header == null || header === '') {
    return null;
  }

  const prefix = `${name}=`;

  for (const pair of header.split(';')) {
    const trimmed = pair.trim();

    if (!trimmed.startsWith(prefix)) {
      continue;
    }

    return decodeOrNull(trimmed.slice(prefix.length));
  }

  return null;
}

/**
 * Percent-decodes a cookie value, treating an undecodable one as absent.
 *
 * Express encodes what it writes with `encodeURIComponent`, so a reader that did not decode
 * would disagree with its own writer about any value containing a character that needs escaping.
 * A session token happens to be base64url — `A-Z`, `a-z`, `0-9`, `-`, `_` and `.` — so nothing
 * is actually encoded today, which is precisely why the mismatch would go unnoticed until the
 * day something else is stored in a cookie.
 *
 * A stray `%` makes `decodeURIComponent` throw a `URIError`. Letting that escape would turn a
 * malformed request header into a `500`, so it is reported as "no cookie" instead: the caller
 * then answers `401`, which is what a token it cannot read deserves.
 */
function decodeOrNull(raw: string): string | null {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}
