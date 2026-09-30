import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CATALOG_PATH,
  fetchCatalog,
  fetchProduct,
  parseProduct,
  parseProductList,
  productPath,
} from './catalog';

/**
 * Pure functions and fetchers with a stubbed `fetch`, so the whole tier stays in the unit band:
 * no DOM, no Next runtime, no API. The parsers are the interesting half — they are what stands
 * between an untrusted response body and the components that render it.
 */

const PAYLOAD = {
  id: '0f2b1c7a-6d3e-4a51-9b8c-1e2f3a4b5c60',
  name: 'Cartaz A3',
  description: 'Impressão em papel couché 300g.',
  price: '12.50',
  photoUrl: null,
  quantity: 4,
  category: 'Cartazes',
};

const ORIGIN = 'http://localhost:3001';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the catalog paths', () => {
  it('builds a product path from the catalog path', () => {
    expect(productPath('abc')).toBe(`${CATALOG_PATH}/abc`);
  });
});

describe('parseProduct', () => {
  it('returns the seven fields of a well-formed product', () => {
    expect(parseProduct(PAYLOAD)).toEqual(PAYLOAD);
  });

  it('accepts a null description and a null photo', () => {
    const parsed = parseProduct({ ...PAYLOAD, description: null, photoUrl: null });

    expect(parsed.description).toBeNull();
    expect(parsed.photoUrl).toBeNull();
  });

  it('keeps a whole price as the string it was sent as', () => {
    expect(parseProduct({ ...PAYLOAD, price: '12.00' }).price).toBe('12.00');
  });

  it('drops a field the app has never heard of', () => {
    expect(parseProduct({ ...PAYLOAD, internalNotes: 'não deve aparecer' })).toEqual(PAYLOAD);
  });

  it.each([
    ['null', null],
    ['a string', 'Cartaz A3'],
    ['a number', 42],
    ['a list', [PAYLOAD]],
  ])('throws when the body is %s', (_label, body) => {
    expect(() => parseProduct(body)).toThrow();
  });

  it('throws when a field is missing', () => {
    const incomplete: Record<string, unknown> = { ...PAYLOAD };
    delete incomplete.name;

    expect(() => parseProduct(incomplete)).toThrow();
  });

  it.each([
    ['id', { id: 1 }],
    ['name', { name: null }],
    ['price', { price: 12.5 }],
    ['quantity', { quantity: '4' }],
    ['category', { category: [] }],
  ])('throws when %s has the wrong type', (_field, override) => {
    expect(() => parseProduct({ ...PAYLOAD, ...override })).toThrow();
  });

  it.each([
    ['description', { description: 12 }],
    ['photoUrl', { photoUrl: false }],
  ])('throws when %s is neither a string nor null', (_field, override) => {
    expect(() => parseProduct({ ...PAYLOAD, ...override })).toThrow();
  });
});

describe('parseProductList', () => {
  it('parses every entry of a list', () => {
    const second = { ...PAYLOAD, id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c61', name: 'Cartaz A2' };

    expect(parseProductList([PAYLOAD, second])).toHaveLength(2);
  });

  it('parses an empty list', () => {
    expect(parseProductList([])).toEqual([]);
  });

  it.each([
    ['an object', PAYLOAD],
    ['a string', 'Cartaz A3'],
    ['null', null],
  ])('throws when the body is %s rather than a list', (_label, body) => {
    expect(() => parseProductList(body)).toThrow();
  });

  it('throws when an entry is malformed', () => {
    expect(() => parseProductList([PAYLOAD, { ...PAYLOAD, quantity: null }])).toThrow();
  });
});

describe('fetchCatalog', () => {
  it('returns the parsed catalog', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse([PAYLOAD])));

    expect(await fetchCatalog(ORIGIN)).toEqual([PAYLOAD]);
  });

  it('asks this server’s own origin for the catalog path', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([]));
    vi.stubGlobal('fetch', fetchMock);

    await fetchCatalog(ORIGIN);

    expect(fetchMock).toHaveBeenCalledWith(`${ORIGIN}${CATALOG_PATH}`, { cache: 'no-store' });
  });

  it('throws when the API answers with an error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, 500)));

    await expect(fetchCatalog(ORIGIN)).rejects.toThrow('500');
  });

  it('throws rather than rendering undefined when the body is malformed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ products: [] })));

    await expect(fetchCatalog(ORIGIN)).rejects.toThrow();
  });
});

describe('fetchProduct', () => {
  it('returns the parsed product', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(PAYLOAD)));

    expect(await fetchProduct(ORIGIN, PAYLOAD.id)).toEqual(PAYLOAD);
  });

  it('asks this server’s own origin for the product path', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(PAYLOAD));
    vi.stubGlobal('fetch', fetchMock);

    await fetchProduct(ORIGIN, PAYLOAD.id);

    expect(fetchMock).toHaveBeenCalledWith(`${ORIGIN}${productPath(PAYLOAD.id)}`, {
      cache: 'no-store',
    });
  });

  it.each([
    ['an identifier belonging to no product', 404],
    ['an identifier that cannot be a product identifier', 400],
  ])('resolves to null for %s, which the API answers %i', async (_label, status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, status)));

    expect(await fetchProduct(ORIGIN, PAYLOAD.id)).toBeNull();
  });

  it('reads a rejection without trying to parse its body', async () => {
    // The body is deliberately not a product: resolving to null rather than throwing is what
    // shows the rejection was recognised as one instead of being handed to the parser.
    const body = { message: 'Bad Request' };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(body, 400)));

    expect(await fetchProduct(ORIGIN, PAYLOAD.id)).toBeNull();
  });

  it('throws when the API answers with a fault', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, 503)));

    await expect(fetchProduct(ORIGIN, PAYLOAD.id)).rejects.toThrow('503');
  });

  // Only 400 and 404 are translated into a missing product. These are the near misses — the
  // statuses a reader might reasonably expect to join them, and which must not.
  it.each([
    ['an unhandled server fault', 500],
    ['a bad gateway', 502],
    ['an unavailable API', 503],
    ['a rate limit', 429],
    ['a demand for credentials', 401],
    ['a refusal', 403],
  ])('throws on %s, answered %i', async (_label, status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, status)));

    await expect(fetchProduct(ORIGIN, PAYLOAD.id)).rejects.toThrow(String(status));
  });

  it('throws when the API cannot be reached at all', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    await expect(fetchProduct(ORIGIN, PAYLOAD.id)).rejects.toThrow('fetch failed');
  });

  it('throws when the API answers 200 with a body that is not a product', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ products: [] })));

    await expect(fetchProduct(ORIGIN, PAYLOAD.id)).rejects.toThrow();
  });
});
