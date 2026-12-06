import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, ApiError, UNAUTHORIZED_STATUS } from './api';

/**
 * The console's single door to the API, tested with `fetch` stubbed at the boundary.
 *
 * `fetch` is the boundary in the sense `docs/standards/testing.md` means: it is the one thing here
 * that would otherwise reach the network, so it is the one thing replaced. Everything above it —
 * how a status becomes an exception, what a body that is not JSON does, whether the session flag
 * is set — is ordinary code and is asserted rather than mocked.
 */

const PATH = '/api/admin/products';

interface Stub {
  calls: RequestInit[];
  paths: string[];
}

/** Replaces `fetch` with one that answers the given response, recording what it was asked. */
function stubFetch(response: Response): Stub {
  const stub: Stub = { calls: [], paths: [] };

  vi.stubGlobal('fetch', (path: string, init: RequestInit = {}) => {
    stub.paths.push(path);
    stub.calls.push(init);

    return Promise.resolve(response);
  });

  return stub;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('apiRequest sends the session with every request', () => {
  it('includes credentials, which is the only way the HttpOnly cookie is attached', async () => {
    const stub = stubFetch(jsonResponse([]));

    await apiRequest(PATH);

    expect(stub.calls[0]?.credentials).toBe('include');
  });

  it('includes credentials on a write as well', async () => {
    const stub = stubFetch(jsonResponse({ id: 'a' }, 201));

    await apiRequest(PATH, { method: 'POST', body: { name: 'Cartaz A3' } });

    expect(stub.calls[0]?.credentials).toBe('include');
  });

  it('requests the path it was given', async () => {
    const stub = stubFetch(jsonResponse([]));

    await apiRequest('/api/admin/auth/me');

    expect(stub.paths).toEqual(['/api/admin/auth/me']);
  });

  it('defaults to GET with no body and no content type', async () => {
    const stub = stubFetch(jsonResponse([]));

    await apiRequest(PATH);

    expect(stub.calls[0]?.method).toBe('GET');
    expect(stub.calls[0]?.body).toBeUndefined();
    expect(stub.calls[0]?.headers).toBeUndefined();
  });

  it('serializes the body as JSON and says so', async () => {
    const stub = stubFetch(jsonResponse({ id: 'a' }, 201));

    await apiRequest(PATH, { method: 'POST', body: { name: 'Cartaz A3', quantity: 5 } });

    expect(stub.calls[0]?.method).toBe('POST');
    expect(stub.calls[0]?.body).toBe(JSON.stringify({ name: 'Cartaz A3', quantity: 5 }));
    expect(stub.calls[0]?.headers).toEqual({ 'content-type': 'application/json' });
  });

  it('sends no body for a request that carries a method and nothing else', async () => {
    const stub = stubFetch(jsonResponse({ id: 'a' }));

    await apiRequest(`${PATH}/a`, { method: 'DELETE' });

    expect(stub.calls[0]?.method).toBe('DELETE');
    expect(stub.calls[0]?.body).toBeUndefined();
  });
});

describe('apiRequest answers with the parsed body', () => {
  it('answers with the object the API sent', async () => {
    const product = { id: 'a', name: 'Cartaz A3', published: false };
    stubFetch(jsonResponse(product));

    expect(await apiRequest(`${PATH}/a`)).toEqual(product);
  });

  it('answers with a list the API sent', async () => {
    stubFetch(jsonResponse([{ id: 'a' }, { id: 'b' }]));

    expect(await apiRequest(PATH)).toEqual([{ id: 'a' }, { id: 'b' }]);
  });

  it('answers a null for an empty body rather than throwing', async () => {
    // A `204` must carry no body at all, which is exactly the case this handles.
    stubFetch(new Response(null, { status: 204 }));

    expect(await apiRequest(`${PATH}/a`, { method: 'DELETE' })).toBeNull();
  });

  it('answers the parsed null of a body that literally says null', async () => {
    // The case that makes a sentinel necessary internally: this must not be confused with a body
    // that failed to parse, which is an error.
    stubFetch(jsonResponse(null));

    expect(await apiRequest(PATH)).toBeNull();
  });

  it('does not treat a success body it cannot parse as a product', async () => {
    stubFetch(new Response('<html>not json</html>', { status: 200 }));

    await expect(apiRequest(PATH)).rejects.toThrow(/not JSON/);
  });
});

describe('apiRequest throws on a refused request', () => {
  it('throws an ApiError carrying the status', async () => {
    stubFetch(jsonResponse({ statusCode: 404, message: 'Product not found' }, 404));

    const error = await apiRequest(`${PATH}/a`).catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
  });

  it('carries the API’s own message, so a rejection says why', async () => {
    stubFetch(jsonResponse({ statusCode: 400, message: 'price must be a decimal figure' }, 400));

    const error = await apiRequest(PATH, { method: 'POST', body: {} }).catch(
      (thrown: unknown) => thrown,
    );

    expect((error as ApiError).message).toBe('price must be a decimal figure');
  });

  it('joins the array of messages a validation failure produces', async () => {
    stubFetch(
      jsonResponse(
        { statusCode: 400, message: ['name should not be empty', 'price is required'] },
        400,
      ),
    );

    const error = await apiRequest(PATH, { method: 'POST', body: {} }).catch(
      (thrown: unknown) => thrown,
    );

    expect((error as ApiError).message).toBe('name should not be empty, price is required');
  });

  it('falls back to the status when the error body is not JSON', async () => {
    // A proxy or a crashed process answers `5xx` with a page, and that page must not become the
    // message a person is shown.
    stubFetch(new Response('<html>Bad Gateway</html>', { status: 502 }));

    const error = await apiRequest(PATH).catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(502);
    expect((error as ApiError).message).toContain('502');
  });

  it('falls back to the status when the error body is JSON but says nothing', async () => {
    stubFetch(jsonResponse({ statusCode: 500 }, 500));

    const error = await apiRequest(PATH).catch((thrown: unknown) => thrown);

    expect((error as ApiError).message).toContain('500');
  });

  it('reports a refused session as a 401 rather than as a failure', async () => {
    // The distinction the session hook depends on: this is not "the console is broken", it is
    // "you are not signed in", and it is the status that says which.
    stubFetch(jsonResponse({ statusCode: UNAUTHORIZED_STATUS }, UNAUTHORIZED_STATUS));

    const error = await apiRequest(PATH).catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(UNAUTHORIZED_STATUS);
  });
});
