import type { AdminSession } from './contracts';
import { ApiError, UNAUTHORIZED_STATUS } from './api';

/**
 * The two routes that answer *who is signed in* — one by establishing a session and one by
 * reporting it — and the parser for the answer.
 *
 * There is no local session state anywhere in this app, and that is the point rather than an
 * omission: the session lives in an `HttpOnly` cookie that no script can read, so "is somebody
 * signed in" is a question only the server can answer. `GET /api/admin/auth/me` is how it is asked,
 * and it is asked rather than assumed because a cookie that expired, was revoked by a version
 * change, or was cleared in another tab looks exactly like one that works.
 */

export const SIGN_IN_PATH = '/api/admin/auth/login';

/** The route the console asks about its own session. Requires one, and answers `401` without. */
export const SESSION_PATH = '/api/admin/auth/me';

/**
 * The credentials the sign-in form submits.
 *
 * Name and password, exactly as `LoginDto` declares them. Both are required and neither is
 * trimmed, so a password with a leading space is the password that was typed — the same reading
 * the API takes.
 */
export interface SignInCredentials {
  username: string;
  password: string;
}

/** A JSON object, and not an array: `typeof null === 'object'`, hence the second check. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Reads the signed-in account's name out of a `me` response.
 *
 * One field, and named rather than spread, so that the password hash and the token version the
 * server's row carries cannot arrive in the console by a future edit that widens `AdminSession`.
 */
export function parseAdminSession(value: unknown): AdminSession {
  if (!isRecord(value) || typeof value.username !== 'string') {
    throw new Error('The admin API did not answer with a session naming an account.');
  }

  return { username: value.username };
}

/**
 * Whether a failed request failed because there is no valid session.
 *
 * The console's pages answer this question the same way, by sending the person to sign in — and
 * they answer it from the *status*, never from the message, because the message belongs to the API
 * and could be reworded (or be in English, as all of them are) without changing what happened.
 *
 * `instanceof ApiError` rather than a bare status comparison: a thrown value that is not a refused
 * request is a fault, and a fault is not an expired session — telling somebody to sign in when the
 * API is unreachable would send them round a loop they cannot get out of.
 */
export function isRefusedSession(error: unknown): boolean {
  return error instanceof ApiError && error.status === UNAUTHORIZED_STATUS;
}

/**
 * How many more times a console read is attempted after it fails.
 *
 * One, for the failures worth retrying at all. More would be three attempts at a request that has
 * already answered twice, and the console's failures are not flaky — they are a session, a
 * database, or an API that is not up yet.
 */
export const READ_RETRY_LIMIT = 1;

/**
 * Whether a failed read should be attempted again, given the attempts already made.
 *
 * `failureCount` is zero on the first failure, which is how TanStack Query counts: the check runs
 * before the counter is incremented, so `failureCount < READ_RETRY_LIMIT` is exactly one retry.
 *
 * A refusal for want of a session is never retried. The answer cannot change, the retry costs a
 * second of somebody's attention, and it delays the thing the console is about to do with that
 * answer — send them to sign in. The screen would otherwise sit on an error for a round trip it
 * already knows the outcome of.
 *
 * Everything else gets its one retry: the API restarting and the momentary network drop are both
 * real here, and both are gone by the second attempt.
 */
export function shouldRetryRead(failureCount: number, error: unknown): boolean {
  return failureCount < READ_RETRY_LIMIT && !isRefusedSession(error);
}
