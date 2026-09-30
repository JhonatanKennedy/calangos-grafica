import { describe, expect, it } from 'vitest';
import { parseHealthResponse } from './health';

const VALID_BODY = { status: 'ok', service: 'calangos-api' };

describe('parseHealthResponse', () => {
  it('accepts the payload the health route actually returns', () => {
    expect(parseHealthResponse(VALID_BODY)).toEqual(VALID_BODY);
  });

  it('drops fields the payload carries beyond the documented contract', () => {
    const withExtra = { ...VALID_BODY, quantity: 12 };

    expect(parseHealthResponse(withExtra)).toEqual(VALID_BODY);
  });

  it.each([null, undefined, 'ok', 42])('rejects a non-object body: %s', (body) => {
    expect(() => parseHealthResponse(body)).toThrow();
  });

  it('rejects an object with no status', () => {
    expect(() => parseHealthResponse({ service: 'calangos-api' })).toThrow();
  });

  it('rejects a status other than ok', () => {
    expect(() => parseHealthResponse({ status: 'degraded', service: 'calangos-api' })).toThrow();
  });

  it('rejects a missing service name', () => {
    expect(() => parseHealthResponse({ status: 'ok' })).toThrow();
  });
});
