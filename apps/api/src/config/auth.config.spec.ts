import { describe, expect, it } from 'vitest';
import {
  AUTH_CONFIG,
  DEFAULT_SESSION_TTL_SECONDS,
  JWT_SECRET_KEY,
  SESSION_TTL_SECONDS_KEY,
  authConfigProvider,
  readAuthConfig,
  type AuthConfigSource,
} from './auth.config';

const SECRET = 'a-secret-long-enough-to-be-plausible-for-a-test';

/**
 * A stand-in for `ConfigService` holding exactly the values a test names.
 *
 * This is the reason `AuthConfigSource` is a structural type rather than `ConfigService` itself:
 * the real service falls back to `process.env`, so "the secret is absent" would be a statement
 * about the machine running the suite rather than about the function.
 */
function sourceOf(values: Record<string, string>): AuthConfigSource {
  return { get: (key) => values[key] };
}

describe('readAuthConfig', () => {
  it('returns the signing secret it was given', () => {
    const config = readAuthConfig(sourceOf({ [JWT_SECRET_KEY]: SECRET }));

    expect(config.jwtSecret).toBe(SECRET);
  });

  it('names the missing variable when the secret is absent', () => {
    const read = () => readAuthConfig(sourceOf({}));

    expect(read).toThrowError(/JWT_SECRET/);
  });

  it('treats an empty secret as absent rather than signing with nothing', () => {
    const read = () => readAuthConfig(sourceOf({ [JWT_SECRET_KEY]: '' }));

    expect(read).toThrowError(/JWT_SECRET/);
  });

  it('falls back to the default lifetime when none is configured', () => {
    const config = readAuthConfig(sourceOf({ [JWT_SECRET_KEY]: SECRET }));

    expect(config.sessionTtlSeconds).toBe(DEFAULT_SESSION_TTL_SECONDS);
  });

  it('falls back to the default lifetime when the configured one is empty', () => {
    const config = readAuthConfig(
      sourceOf({ [JWT_SECRET_KEY]: SECRET, [SESSION_TTL_SECONDS_KEY]: '' }),
    );

    expect(config.sessionTtlSeconds).toBe(DEFAULT_SESSION_TTL_SECONDS);
  });

  it('parses a configured lifetime as a number of seconds', () => {
    const config = readAuthConfig(
      sourceOf({ [JWT_SECRET_KEY]: SECRET, [SESSION_TTL_SECONDS_KEY]: '3600' }),
    );

    expect(config.sessionTtlSeconds).toBe(3600);
  });

  it('rejects a lifetime with a unit suffix rather than reading a number out of it', () => {
    // `Number.parseInt('3600s')` is 3600, which would silently accept a value that is not a
    // number of seconds. This is the case that separates `Number` from `parseInt`.
    const read = () =>
      readAuthConfig(sourceOf({ [JWT_SECRET_KEY]: SECRET, [SESSION_TTL_SECONDS_KEY]: '3600s' }));

    expect(read).toThrowError(/SESSION_TTL_SECONDS/);
  });

  it.each(['0', '-1', '1.5', 'forever'])(
    'rejects the lifetime %s rather than quietly substituting the default',
    (ttl) => {
      const read = () =>
        readAuthConfig(sourceOf({ [JWT_SECRET_KEY]: SECRET, [SESSION_TTL_SECONDS_KEY]: ttl }));

      expect(read).toThrowError(/SESSION_TTL_SECONDS/);
    },
  );
});

describe('authConfigProvider', () => {
  it('is registered under the token the rest of the app injects', () => {
    // The provider is the only thing that makes the read happen at bootstrap, so the token it
    // publishes has to be the one consumers ask for.
    expect(authConfigProvider.provide).toBe(AUTH_CONFIG);
  });

  it('produces the parsed config from a source', () => {
    const config = authConfigProvider.useFactory(sourceOf({ [JWT_SECRET_KEY]: SECRET }));

    expect(config.jwtSecret).toBe(SECRET);
  });
});
