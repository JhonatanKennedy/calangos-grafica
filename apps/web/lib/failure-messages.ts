import { ApiError, UNAUTHORIZED_STATUS } from './api';

/**
 * What the console tells somebody when a request did not do what they asked.
 *
 * One module for both screens rather than one per form, because the rules are the same rules seen
 * twice: the UI is pt-BR while every message the API sends is English, so a failure has to be
 * translated rather than passed through; and which sentence is right depends on the status rather
 * than on the body.
 *
 * Pure functions of the error, so every branch — a refusal, a rejected body, a fault, a thrown
 * value that is not an error at all — is testable without a browser.
 */

/** The status the API answers when a body violates the contract. */
const REFUSED_BODY_STATUS = 400;

/**
 * The refused-body message is deliberately vaguer than a field-by-field report.
 *
 * The API's `ValidationPipe` answers a `400` with a precise English sentence naming the field
 * (`price must be a decimal figure…`), and showing it would put an English line in a Portuguese
 * screen. It is not translated here either, because that would mean this app owning a copy of the
 * API's field rules — the two would drift, and the copy is the one that would be wrong. The fields
 * instead carry the browser's own constraints (`required`, `pattern`, `maxLength`), whose messages
 * are already localised, so a `400` from the form reads as "check the fields" rather than as a
 * field-by-field report.
 */
const REFUSED_BODY_MESSAGE = 'Confira os campos: o servidor recusou os dados enviados.';

const EXPIRED_SESSION_MESSAGE = 'Sua sessão expirou. Entre novamente.';

const WRITE_FAILED_MESSAGE = 'Não foi possível salvar. Tente novamente.';

/** Shown for a sign-in refusal, whether the username or the password was the part that failed. */
const REFUSED_CREDENTIALS_MESSAGE = 'Usuário ou senha incorretos.';

const SIGN_IN_FAILED_MESSAGE = 'Não foi possível entrar. Tente novamente.';

/**
 * The sign-in screen's message.
 *
 * One sentence covers *both* refusals — an unknown username and a wrong password — because
 * `admin-auth` requires them to be indistinguishable. Deriving it from the status rather than from
 * the body is what keeps them identical, so a later edit cannot start reporting which half was
 * wrong.
 */
export function signInFailureMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === UNAUTHORIZED_STATUS) {
    return REFUSED_CREDENTIALS_MESSAGE;
  }

  return SIGN_IN_FAILED_MESSAGE;
}

/**
 * A write's message, for the person who submitted it.
 *
 * Three statuses that mean three different things to the person reading them: the body was refused
 * (something they typed), the session is gone (nothing they typed), or the API is not answering.
 * Collapsing these into one sentence would tell somebody their price was wrong when what actually
 * happened is that they were signed out.
 */
export function writeFailureMessage(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return WRITE_FAILED_MESSAGE;
  }

  if (error.status === UNAUTHORIZED_STATUS) {
    return EXPIRED_SESSION_MESSAGE;
  }

  return error.status === REFUSED_BODY_STATUS ? REFUSED_BODY_MESSAGE : WRITE_FAILED_MESSAGE;
}
