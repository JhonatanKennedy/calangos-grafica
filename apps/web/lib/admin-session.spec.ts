import { describe, expect, it } from 'vitest';
import { ApiError, UNAUTHORIZED_STATUS } from './api';
import { isRefusedSession, parseAdminSession, shouldRetryRead } from './admin-session';

describe('parseAdminSession', () => {
  it('reads the signed-in account', () => {
    expect(parseAdminSession({ username: 'admin' })).toEqual({ username: 'admin' });
  });

  it('keeps nothing but the name', () => {
    const withSecrets = {
      username: 'admin',
      passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$…',
      tokenVersion: 3,
    };

    // The account row carries a password hash and a token version. Neither is in `AdminSession`,
    // and this is the layer that makes sure of it.
    expect(parseAdminSession(withSecrets)).toEqual({ username: 'admin' });
  });

  it.each([
    ['no username', { tokenVersion: 1 }],
    ['a username that is not a string', { username: 42 }],
    ['a null username', { username: null }],
  ])('refuses %s', (_description, payload) => {
    expect(() => parseAdminSession(payload)).toThrow();
  });

  it.each([null, undefined, 'admin', 42])('refuses a body that is not an object: %s', (value) => {
    expect(() => parseAdminSession(value)).toThrow();
  });
});

describe('isRefusedSession', () => {
  it('is true for a request the API refused for want of a session', () => {
    expect(isRefusedSession(new ApiError(UNAUTHORIZED_STATUS, 'Unauthorized'))).toBe(true);
  });

  it('is false for a refusal about anything else', () => {
    // A `404` on a product that is gone, or a `400` on a body — the person is signed in and the
    // answer to these is a message, not the sign-in page.
    expect(isRefusedSession(new ApiError(400, 'price must be a decimal figure'))).toBe(false);
    expect(isRefusedSession(new ApiError(404, 'Product not found'))).toBe(false);
  });

  it('is false for a fault, which is not an expired session', () => {
    // The case that matters: sending somebody to sign in while the API is unreachable is a loop
    // they cannot leave.
    expect(isRefusedSession(new TypeError('fetch failed'))).toBe(false);
    expect(isRefusedSession(new Error('The API answered 500 with a body that is not JSON.'))).toBe(
      false,
    );
  });

  it('is false for a thrown value that is not an error at all', () => {
    expect(isRefusedSession(undefined)).toBe(false);
    expect(isRefusedSession('401')).toBe(false);
  });
});

describe('shouldRetryRead', () => {
  it('tries a failed read once more', () => {
    expect(shouldRetryRead(0, new TypeError('fetch failed'))).toBe(true);
  });

  it('gives up after that one retry', () => {
    expect(shouldRetryRead(1, new TypeError('fetch failed'))).toBe(false);
  });

  it('does not retry a refusal for want of a session, which cannot change', () => {
    // One round trip is the whole difference between the console showing sign-in promptly and
    // showing an error it is about to replace.
    expect(shouldRetryRead(0, new ApiError(UNAUTHORIZED_STATUS, 'Unauthorized'))).toBe(false);
    expect(shouldRetryRead(1, new ApiError(UNAUTHORIZED_STATUS, 'Unauthorized'))).toBe(false);
  });

  it('still retries a refusal about something else', () => {
    expect(shouldRetryRead(0, new ApiError(404, 'Product not found'))).toBe(true);
  });
});
