import { describe, expect, it } from 'vitest';
import { SESSION_COOKIE_NAME, readCookie } from './cookie';

/** A plausible session token: base64url, which is what a JWT looks like on the wire. */
const TOKEN = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhYmMifQ.3Jb-x_9Q';

describe('readCookie', () => {
  it('returns the value of the named cookie', () => {
    expect(readCookie(`${SESSION_COOKIE_NAME}=${TOKEN}`, SESSION_COOKIE_NAME)).toBe(TOKEN);
  });

  it('reports an absent cookie as null', () => {
    expect(readCookie('theme=dark', SESSION_COOKIE_NAME)).toBeNull();
  });

  it('reports a missing header as null', () => {
    expect(readCookie(undefined, SESSION_COOKIE_NAME)).toBeNull();
  });

  it('reports an empty header as null', () => {
    expect(readCookie('', SESSION_COOKIE_NAME)).toBeNull();
  });

  it('picks the named cookie out of several', () => {
    const header = `theme=dark; ${SESSION_COOKIE_NAME}=${TOKEN}; locale=pt-BR`;

    expect(readCookie(header, SESSION_COOKIE_NAME)).toBe(TOKEN);
  });

  it('reads a cookie that is first or last in the header', () => {
    const first = `${SESSION_COOKIE_NAME}=${TOKEN}; theme=dark`;
    const last = `theme=dark; ${SESSION_COOKIE_NAME}=${TOKEN}`;

    expect(readCookie(first, SESSION_COOKIE_NAME)).toBe(TOKEN);
    expect(readCookie(last, SESSION_COOKIE_NAME)).toBe(TOKEN);
  });

  it('tolerates the whitespace a browser is free to include', () => {
    expect(
      readCookie(`  theme=dark ;   ${SESSION_COOKIE_NAME}=${TOKEN}  ; `, SESSION_COOKIE_NAME),
    ).toBe(TOKEN);
  });

  it('keeps an equals sign that is part of the value', () => {
    // Only the first `=` separates name from value. Splitting on every `=` would truncate a
    // base64-padded token, and the failure would look like an intermittent `401`.
    expect(readCookie(`${SESSION_COOKIE_NAME}=abc=def`, SESSION_COOKIE_NAME)).toBe('abc=def');
  });

  it('does not match a cookie whose name merely ends with the one asked for', () => {
    expect(readCookie(`xtoken=${TOKEN}`, SESSION_COOKIE_NAME)).toBeNull();
    expect(readCookie(`not-token=${TOKEN}`, SESSION_COOKIE_NAME)).toBeNull();
  });

  it('distinguishes a present but empty cookie from an absent one', () => {
    // The caller has to be able to tell these apart: an empty value is a header that arrived
    // saying nothing, and treating it as "no cookie present" would be a claim this function
    // cannot support.
    expect(readCookie(`${SESSION_COOKIE_NAME}=`, SESSION_COOKIE_NAME)).toBe('');
  });

  it('percent-decodes the value', () => {
    // Express writes with `encodeURIComponent`, so a reader that did not decode would disagree
    // with its own writer about any value needing an escape.
    expect(
      readCookie(`${SESSION_COOKIE_NAME}=${encodeURIComponent('a b/c')}`, SESSION_COOKIE_NAME),
    ).toBe('a b/c');
  });

  it('treats an undecodable value as no cookie rather than throwing', () => {
    // A stray `%` makes `decodeURIComponent` throw. Letting that escape would turn a malformed
    // header into a `500`; reporting "no cookie" turns it into a `401`.
    expect(readCookie(`${SESSION_COOKIE_NAME}=%E0%A4%A`, SESSION_COOKIE_NAME)).toBeNull();
  });
});
