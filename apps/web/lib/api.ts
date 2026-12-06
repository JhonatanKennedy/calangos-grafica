/**
 * The one place the admin console talks to the API.
 *
 * Two things make this worth a module rather than a `fetch` call in each component, and they are
 * both rules rather than conveniences:
 *
 * - **`credentials: 'include'` is set here and nowhere else.** The session cookie is `HttpOnly`,
 *   so no script can read it and therefore none can attach it by hand. A component that called
 *   `fetch` directly would send no session, and the failure would look like a permissions problem
 *   rather than a missing flag.
 * - **A refused request throws rather than returning.** `CLAUDE.md` requires the API to answer
 *   with an HTTP status and never with an error object under a `200`, so a response that is not
 *   `ok` is a failure here, and the component never has to check.
 *
 * ## Why the status is on the error
 *
 * `ApiError` carries the status because one of them means something other than *failed*: `401` is
 * *you are not signed in*, and the console answers it by showing the sign-in page. That
 * distinction has to exist somewhere, and this is the only layer that knows both the status and
 * the request that produced it.
 */

/**
 * The status that means this request carried no valid session.
 *
 * Named because it is read in two places for two different reasons — the session hook decides
 * whether a session exists, and a mutation's caller decides whether to tell the person their work
 * was refused or to send them to sign in — and a bare `401` in both would be a number whose
 * meaning has to be remembered.
 */
export const UNAUTHORIZED_STATUS = 401;

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export type ApiMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export interface ApiRequest {
  method?: ApiMethod;
  /** Serialized as JSON. Absent for a `GET` and a `DELETE`, which have no body. */
  body?: unknown;
}

/**
 * Performs a request against the API and answers with its parsed body.
 *
 * The body is `unknown` rather than a type parameter. A generic return would be a claim this
 * function cannot check — it has not looked at the payload — and the console's shapes are checked
 * where the catalog's already are: by a parser at the boundary, in `lib/`.
 *
 * `null` means a body that was empty, which is what a `204` or an empty `200` produces. Every
 * route in this admin API answers with JSON, so this is a case the current routes do not reach;
 * it is handled rather than left to throw so that a future one does not have to.
 */
export async function apiRequest(path: string, options: ApiRequest = {}): Promise<unknown> {
  const { method = 'GET', body } = options;

  const response = await fetch(path, {
    method,
    credentials: 'include',
    ...(body === undefined
      ? {}
      : {
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        }),
  });

  const text = await response.text();

  if (!response.ok) {
    throw new ApiError(response.status, refusalMessage(text, response.status));
  }

  return text === '' ? null : parseBody(text, response.status);
}

/**
 * What to show the person whose write was refused.
 *
 * The API's `ValidationPipe` answers with Nest's error shape, whose `message` is sometimes one
 * string and sometimes an array of them — one per failed constraint. It is read here so a
 * validation failure arrives as the reason it failed rather than as "400", and every other kind of
 * body falls back to the status, because a refusal is not less of a refusal for being unparsable.
 */
function refusalMessage(text: string, status: number): string {
  const body = tryParse(text);
  const message = isRecord(body) ? body.message : undefined;

  if (typeof message === 'string') {
    return message;
  }

  if (Array.isArray(message)) {
    return message.filter((entry) => typeof entry === 'string').join(', ');
  }

  return `The API refused the request with ${status}.`;
}

/**
 * A sentinel rather than `null`, because `JSON.parse('null')` is a perfectly good `null` and the
 * two have to be told apart.
 */
const UNPARSABLE = Symbol('unparsable');

function tryParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return UNPARSABLE;
  }
}

/**
 * Parses a body that arrived with a success status.
 *
 * A failure here is a genuine fault rather than a refusal: something answered `2xx` with something
 * that is not JSON, so it is thrown as an ordinary `Error`. Wrapping it in an `ApiError` would
 * make it look like a rejection the caller could report and move on from.
 */
function parseBody(text: string, status: number): unknown {
  const body = tryParse(text);

  if (body === UNPARSABLE) {
    throw new Error(`The API answered ${status} with a body that is not JSON.`);
  }

  return body;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
