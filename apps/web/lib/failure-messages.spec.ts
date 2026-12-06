import { describe, expect, it } from 'vitest';
import { ApiError, UNAUTHORIZED_STATUS } from './api';
import { signInFailureMessage, writeFailureMessage } from './failure-messages';

/**
 * The console's translations of a failed request.
 *
 * These are asserted rather than eyeballed in a browser because the interesting cases are the ones
 * a person in front of the screen cannot see: an unknown username and a wrong password have to
 * produce the *same* sentence, and a fault has to stop short of blaming the credentials. Both are
 * properties, not strings, and both survive an edit that made them wrong.
 */

const NOT_FOUND_STATUS = 404;
const REFUSED_BODY_STATUS = 400;
const SERVER_FAULT_STATUS = 500;

/** The API's own message, in English, which must never reach the screen untranslated. */
const API_MESSAGE = 'price must be a decimal figure';

function apiError(status: number): ApiError {
  return new ApiError(status, API_MESSAGE);
}

describe('signInFailureMessage', () => {
  it('turns a refused sign-in into a Portuguese sentence', () => {
    expect(signInFailureMessage(apiError(UNAUTHORIZED_STATUS))).toBe('Usuário ou senha incorretos.');
  });

  it('does not pass the API’s English message through', () => {
    expect(signInFailureMessage(apiError(UNAUTHORIZED_STATUS))).not.toContain(API_MESSAGE);
  });

  it('says the same thing for a refusal whatever the API put in the body', () => {
    // The requirement is that an unknown username and a wrong password are indistinguishable, so
    // the sentence must be a function of the status alone. Two errors that differ only in their
    // message stand in for the two refusals.
    const wrongPassword = new ApiError(UNAUTHORIZED_STATUS, 'Invalid credentials');
    const unknownUsername = new ApiError(UNAUTHORIZED_STATUS, 'User not found');

    expect(signInFailureMessage(unknownUsername)).toBe(signInFailureMessage(wrongPassword));
  });

  it('does not blame the credentials when the API itself failed', () => {
    const message = signInFailureMessage(apiError(SERVER_FAULT_STATUS));

    expect(message).toBe('Não foi possível entrar. Tente novamente.');
    expect(message).not.toContain('senha');
  });

  it('reports an unreachable API as a failure to sign in', () => {
    expect(signInFailureMessage(new TypeError('fetch failed'))).toBe(
      'Não foi possível entrar. Tente novamente.',
    );
  });

  it('survives a value that was thrown and is not an error at all', () => {
    expect(signInFailureMessage('boom')).toBe('Não foi possível entrar. Tente novamente.');
    expect(signInFailureMessage(undefined)).toBe('Não foi possível entrar. Tente novamente.');
  });

  it('always answers with something to show', () => {
    const thrown: unknown[] = [apiError(UNAUTHORIZED_STATUS), apiError(500), null, 0, {}];

    for (const error of thrown) {
      expect(signInFailureMessage(error)).not.toBe('');
    }
  });
});

describe('writeFailureMessage', () => {
  it('tells somebody their session expired rather than blaming what they typed', () => {
    // The distinction this module exists for: a signed-out person submitting a perfectly good form
    // must not be told the form was wrong.
    expect(writeFailureMessage(apiError(UNAUTHORIZED_STATUS))).toBe(
      'Sua sessão expirou. Entre novamente.',
    );
  });

  it('points a rejected body back at the fields', () => {
    expect(writeFailureMessage(apiError(REFUSED_BODY_STATUS))).toBe(
      'Confira os campos: o servidor recusou os dados enviados.',
    );
  });

  it('does not pass the API’s English validation message through', () => {
    expect(writeFailureMessage(apiError(REFUSED_BODY_STATUS))).not.toContain(API_MESSAGE);
  });

  it('reports a write that failed for any other reason as a failure to save', () => {
    expect(writeFailureMessage(apiError(SERVER_FAULT_STATUS))).toBe(
      'Não foi possível salvar. Tente novamente.',
    );
    expect(writeFailureMessage(apiError(NOT_FOUND_STATUS))).toBe(
      'Não foi possível salvar. Tente novamente.',
    );
  });

  it('reports an unreachable API as a failure to save', () => {
    expect(writeFailureMessage(new TypeError('fetch failed'))).toBe(
      'Não foi possível salvar. Tente novamente.',
    );
  });

  it('survives a value that was thrown and is not an error at all', () => {
    expect(writeFailureMessage('boom')).toBe('Não foi possível salvar. Tente novamente.');
    expect(writeFailureMessage(null)).toBe('Não foi possível salvar. Tente novamente.');
  });

  it('tells a refused body apart from an expired session', () => {
    // Both are `4xx` from the same form, and the whole point is that they read differently.
    expect(writeFailureMessage(apiError(REFUSED_BODY_STATUS))).not.toBe(
      writeFailureMessage(apiError(UNAUTHORIZED_STATUS)),
    );
  });

  it('always answers with something to show', () => {
    const thrown: unknown[] = [apiError(UNAUTHORIZED_STATUS), apiError(400), undefined, 0, {}];

    for (const error of thrown) {
      expect(writeFailureMessage(error)).not.toBe('');
    }
  });
});
