import { ConfigService } from '@nestjs/config';

/**
 * The env var the session-signing key comes from. Named once so it is spelled the same in the
 * code, in `.env.example` and in the error a misconfigured deployment sees.
 */
export const JWT_SECRET_KEY = 'JWT_SECRET';

/** The env var the session lifetime comes from, in seconds. Optional. */
export const SESSION_TTL_SECONDS_KEY = 'SESSION_TTL_SECONDS';

/**
 * Eight hours, applied when `SESSION_TTL_SECONDS` is unset or empty.
 *
 * Long enough that somebody registering products does not get signed out mid-task, short enough
 * that a session left open on a shared machine stops being usable the same working day. The
 * console's *handling* of an expired session is deferred with the rest of the interactive auth
 * feature; this is only how long the token itself remains acceptable.
 */
export const DEFAULT_SESSION_TTL_SECONDS = 8 * 60 * 60;

/**
 * The auth settings, already parsed.
 *
 * `sessionTtlSeconds` is a number rather than the raw string so that the one place which knows
 * the value is a duration is also the one place that has to parse it. Anything downstream can
 * pass it straight to the token issuer.
 */
export interface AuthConfig {
  readonly jwtSecret: string;
  readonly sessionTtlSeconds: number;
}

/**
 * The slice of `ConfigService` this module reads.
 *
 * Narrowed deliberately. `readAuthConfig` is the kind of function whose interesting behaviour is
 * what it does with an *absent* value, and a real `ConfigService` falls back to `process.env`
 * after its own internal config — so a test asserting "throws when the secret is missing" would
 * pass or fail depending on what the machine running it happens to export. A structural type
 * lets the test hand over a plain object and say what it means.
 */
export interface AuthConfigSource {
  get(key: string): string | undefined;
}

/** The DI token for the parsed config, so nothing downstream reads the raw variables again. */
export const AUTH_CONFIG = Symbol('AUTH_CONFIG');

/**
 * Fails at boot, in the config layer, rather than at the first sign-in attempt.
 *
 * An API that starts without a signing key has two possible behaviours and both are bad: it
 * signs with `undefined`, and every deployment that shares that mistake can mint a token for
 * every other one; or it fails later, at a request, where the cause is a long way from the
 * symptom. Throwing here means a misconfigured revision never reaches the point of serving
 * traffic, and the message names the variable to set.
 *
 * The minimum is *present*, not *strong*. A length floor would be a rule this change has no
 * mandate to invent, and a secret that is merely short is a deployment's problem to notice —
 * `.env.example` says what a real one looks like.
 */
function readJwtSecret(source: AuthConfigSource): string {
  const secret = source.get(JWT_SECRET_KEY);

  if (secret == null || secret === '') {
    throw new Error(
      `${JWT_SECRET_KEY} is not set, and the admin session cannot be signed without it. Set it in ` +
        'the environment, or in `.env` at the repository root for local development — `.env.example` ' +
        'has a line to copy and a command that generates a suitable value.',
    );
  }

  return secret;
}

/**
 * `Number`, not `Number.parseInt`: `parseInt('60s')` is `60`, which would accept a value that is
 * plainly not a number of seconds and quietly pick a number out of it. `Number` refuses it.
 *
 * Out-of-range and unparseable values throw rather than falling back to the default, because a
 * deployment that asked for a one-hour session and silently got eight has a security setting
 * that does not do what it says.
 */
function readSessionTtlSeconds(source: AuthConfigSource): number {
  const raw = source.get(SESSION_TTL_SECONDS_KEY);

  if (raw == null || raw === '') {
    return DEFAULT_SESSION_TTL_SECONDS;
  }

  const seconds = Number(raw);

  if (!Number.isSafeInteger(seconds) || seconds <= 0) {
    throw new Error(
      `${SESSION_TTL_SECONDS_KEY} is "${raw}", which is not a positive whole number of seconds. ` +
        `Leave it unset to use the default of ${DEFAULT_SESSION_TTL_SECONDS}.`,
    );
  }

  return seconds;
}

/** Reads, parses and validates the auth settings. Called once, at bootstrap. */
export function readAuthConfig(source: AuthConfigSource): AuthConfig {
  return {
    jwtSecret: readJwtSecret(source),
    sessionTtlSeconds: readSessionTtlSeconds(source),
  };
}

/**
 * The provider `AppConfigModule` registers.
 *
 * `useFactory` rather than a class with a constructor: the reading is a plain function with no
 * collaborators beyond the source, and a class here would exist only to give that function a
 * place to live. Nest instantiates every provider of every loaded module at bootstrap, which is
 * what turns a missing `JWT_SECRET` into a startup failure rather than a runtime one.
 */
export const authConfigProvider = {
  provide: AUTH_CONFIG,
  inject: [ConfigService],
  // Typed as the narrow source rather than as `ConfigService`: the factory only ever calls
  // `get`, and saying so here is what lets a test call it with a plain object rather than
  // constructing a real `ConfigService` — which would fall back to `process.env`.
  useFactory: (source: AuthConfigSource) => readAuthConfig(source),
};
