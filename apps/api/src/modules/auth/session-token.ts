/**
 * The claim carrying the account's `tokenVersion` at the moment the session was issued.
 *
 * `sub` is the registered claim for the subject and needs no constant — everyone already knows
 * what it means. This one is ours, and it is the whole mechanism behind "a password change ends
 * existing sessions": the guard compares the number here against the number on the row, so a
 * token issued before the change carries a number that no longer matches.
 *
 * Short because JWT payloads are sent on every request. `sub` and `tv` are the entire payload:
 * no username, no roles, nothing that would make the token worth reading if it leaked.
 */
export const TOKEN_VERSION_CLAIM = 'tv';

/** What a session token is expected to carry, once it has been verified. */
export interface SessionClaims {
  readonly userId: string;
  readonly tokenVersion: number;
}

/**
 * Narrows a decoded JWT payload onto `SessionClaims`, or rejects it.
 *
 * A payload arrives as `unknown`-shaped data from a library that has already checked the
 * signature but says nothing about the contents. Signature-valid is not the same as
 * well-formed: a token signed by an older revision of this API, or one signed with a payload
 * this code no longer writes, would verify and then be read for a claim that is not there.
 *
 * `null` means "not a session this code issued", and every caller turns that into the same
 * refusal it gives an absent cookie. Nothing here throws — a shape check that threw would
 * produce a `500` for a token that merely is not ours, which is both the wrong status and a
 * signal that something is different about it.
 *
 * `Number.isSafeInteger` rather than `typeof … === 'number'`: `NaN` is a number, and
 * `undefined === undefined` would otherwise make two absent versions compare equal — which is a
 * session that outlives the password change meant to end it.
 */
export function toSessionClaims(payload: Record<string, unknown>): SessionClaims | null {
  const userId = payload.sub;
  const tokenVersion = payload[TOKEN_VERSION_CLAIM];

  if (typeof userId !== 'string' || userId === '') {
    return null;
  }

  if (typeof tokenVersion !== 'number' || !Number.isSafeInteger(tokenVersion)) {
    return null;
  }

  return { userId, tokenVersion };
}
