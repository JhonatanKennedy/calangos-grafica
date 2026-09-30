import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap';
import { PrismaService } from '../../src/prisma/prisma.service';

/**
 * The catalog over HTTP: one scenario per scenario in `specs/product-catalog/spec.md`.
 *
 * The application is booted for real and spoken to over a socket, because half of what these
 * requirements are about — the status code a malformed identifier produces, whether a cookie is
 * set, which fields survive serialization — is a property of the bootstrap rather than of any
 * one method. `configureApp` is shared with `main.ts` so the global pipe under test here is the
 * one the server runs.
 */

const LIST_PATH = '/api/public/products';

const PUBLIC_KEYS = ['category', 'description', 'id', 'name', 'photoUrl', 'price', 'quantity'];

const ABSENT_ID = '00000000-0000-0000-0000-000000000000';
const MALFORMED_ID = 'nao-e-um-identificador';

const CATEGORY = 'Cartazes';
const OTHER_CATEGORY = 'Banners';

let app: INestApplication;
let baseUrl: string;
let prisma: PrismaService;

interface NewProduct {
  name: string;
  category?: string;
  published?: boolean;
  price?: string;
  quantity?: number;
  description?: string | null;
  photoUrl?: string | null;
}

async function insertProduct({
  name,
  category = CATEGORY,
  published = true,
  price = '12.50',
  quantity = 5,
  description = null,
  photoUrl = null,
}: NewProduct): Promise<{ id: string }> {
  return prisma.product.create({
    data: { name, category, published, price, quantity, description, photoUrl },
    select: { id: true },
  });
}

interface Fetched {
  status: number;
  headers: Headers;
  body: unknown;
}

async function get(path: string): Promise<Fetched> {
  const response = await fetch(`${baseUrl}${path}`);

  return { status: response.status, headers: response.headers, body: await response.json() };
}

/** Narrows a JSON body to a list of objects, so the assertions below read as English. */
function asList(body: unknown): Record<string, unknown>[] {
  if (!Array.isArray(body)) {
    throw new Error(`Expected a JSON array, received ${JSON.stringify(body)}`);
  }

  return body.map((entry) => {
    if (typeof entry !== 'object' || entry === null) {
      throw new Error(`Expected a JSON object, received ${JSON.stringify(entry)}`);
    }

    return entry as Record<string, unknown>;
  });
}

function asObject(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new Error(`Expected a JSON object, received ${JSON.stringify(body)}`);
  }

  return body as Record<string, unknown>;
}

beforeAll(async () => {
  app = await NestFactory.create(AppModule, { logger: false });
  configureApp(app);
  await app.listen(0);

  const { port } = app.getHttpServer().address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${port}`;
  prisma = app.get(PrismaService);
});

afterAll(async () => {
  await app.close();
});

beforeEach(async () => {
  await prisma.product.deleteMany();
});

describe('The catalog exposes only published products', () => {
  it('lists a published product', async () => {
    await insertProduct({ name: 'Cartaz A3' });

    const { status, body } = await get(LIST_PATH);

    expect(status).toBe(200);
    expect(asList(body).map((product) => product.name)).toEqual(['Cartaz A3']);
  });

  it('leaves an unpublished product out of the list while still answering 200', async () => {
    await insertProduct({ name: 'Rascunho', published: false });

    const { status, body } = await get(LIST_PATH);

    expect(status).toBe(200);
    expect(body).toEqual([]);
  });

  it('answers an unpublished product and a missing one with the same status and body', async () => {
    const draft = await insertProduct({ name: 'Rascunho', published: false });

    const unpublished = await get(`${LIST_PATH}/${draft.id}`);
    const missing = await get(`${LIST_PATH}/${ABSENT_ID}`);

    expect(unpublished.status).toBe(404);
    expect(unpublished.body).toEqual(missing.body);
  });

  it('requires no credentials and sets no cookie on the list', async () => {
    const { status, headers } = await get(LIST_PATH);

    expect(status).toBe(200);
    expect(headers.get('set-cookie')).toBeNull();
  });

  it('requires no credentials and sets no cookie on a single product', async () => {
    const { id } = await insertProduct({ name: 'Cartaz A3' });

    const { status, headers } = await get(`${LIST_PATH}/${id}`);

    expect(status).toBe(200);
    expect(headers.get('set-cookie')).toBeNull();
  });

  it('answers an empty catalog with 200 and an empty list', async () => {
    const { status, body } = await get(LIST_PATH);

    expect(status).toBe(200);
    expect(body).toEqual([]);
  });
});

describe('The public product response names exactly the fields it returns', () => {
  it('returns exactly the seven fields for each listed product', async () => {
    await insertProduct({ name: 'Cartaz A3' });

    const { body } = await get(LIST_PATH);

    expect(Object.keys(asList(body)[0] ?? {}).sort()).toEqual(PUBLIC_KEYS);
  });

  it('returns exactly the seven fields for a retrieved product', async () => {
    const { id } = await insertProduct({ name: 'Cartaz A3' });

    const { body } = await get(`${LIST_PATH}/${id}`);

    expect(Object.keys(asObject(body)).sort()).toEqual(PUBLIC_KEYS);
  });

  it('leaks no publication state and no timestamps at any depth', async () => {
    await insertProduct({ name: 'Cartaz A3' });

    const { body } = await get(LIST_PATH);
    const serialized = JSON.stringify(body);

    expect(serialized).not.toContain('published');
    expect(serialized).not.toContain('createdAt');
    expect(serialized).not.toContain('updatedAt');
  });

  it('keeps an absent description and photo present as nulls', async () => {
    const { id } = await insertProduct({ name: 'Cartaz A3', description: null, photoUrl: null });

    const { body } = await get(`${LIST_PATH}/${id}`);

    expect(body).toEqual({
      id,
      name: 'Cartaz A3',
      description: null,
      price: '12.50',
      photoUrl: null,
      quantity: 5,
      category: CATEGORY,
    });
  });

  it('carries a description and a photo through when they are set', async () => {
    const { id } = await insertProduct({
      name: 'Cartaz A3',
      description: 'Papel couché 300g.',
      photoUrl: 'https://example.test/cartaz.jpg',
    });

    const { body } = await get(`${LIST_PATH}/${id}`);

    expect(asObject(body)).toMatchObject({
      description: 'Papel couché 300g.',
      photoUrl: 'https://example.test/cartaz.jpg',
    });
  });
});

describe('Price is stored data and is never computed', () => {
  it('returns a stored 12.50 as the string "12.50"', async () => {
    const { id } = await insertProduct({ name: 'Cartaz A3', price: '12.50' });

    const { body } = await get(`${LIST_PATH}/${id}`);

    expect(asObject(body).price).toBe('12.50');
  });

  it('returns the identical price on a repeated request', async () => {
    const { id } = await insertProduct({ name: 'Cartaz A3', price: '12.50' });

    const first = await get(`${LIST_PATH}/${id}`);
    const second = await get(`${LIST_PATH}/${id}`);

    expect(asObject(first.body).price).toBe(asObject(second.body).price);
  });

  it('adds no monetary field other than the stored price', async () => {
    await insertProduct({ name: 'Cartaz A3' });

    const { body } = await get(LIST_PATH);
    const monetary = Object.keys(asList(body)[0] ?? {}).filter((key) =>
      /price|cost|total|discount|amount/i.test(key),
    );

    expect(monetary).toEqual(['price']);
  });
});

describe('The catalog list is ordered by product name', () => {
  it('returns products in ascending name order', async () => {
    await insertProduct({ name: 'Zebra' });
    await insertProduct({ name: 'Abelha' });
    await insertProduct({ name: 'Mouse' });

    const { body } = await get(LIST_PATH);

    expect(asList(body).map((product) => product.name)).toEqual(['Abelha', 'Mouse', 'Zebra']);
  });

  it('returns the same order on a repeated request', async () => {
    await insertProduct({ name: 'Zebra' });
    await insertProduct({ name: 'Abelha' });

    const first = await get(LIST_PATH);
    const second = await get(LIST_PATH);

    expect(first.body).toEqual(second.body);
  });
});

describe('The catalog can be filtered by category', () => {
  it('narrows the list to the requested category', async () => {
    await insertProduct({ name: 'Cartaz A3', category: CATEGORY });
    await insertProduct({ name: 'Banner grande', category: OTHER_CATEGORY });

    const { body } = await get(`${LIST_PATH}?category=${CATEGORY}`);

    expect(asList(body).map((product) => product.name)).toEqual(['Cartaz A3']);
  });

  it('matches the category exactly', async () => {
    await insertProduct({ name: 'Cartaz A3', category: CATEGORY });

    const { status, body } = await get(`${LIST_PATH}?category=cartazes`);

    expect(status).toBe(200);
    expect(body).toEqual([]);
  });

  it('returns every published product when no category is given', async () => {
    await insertProduct({ name: 'Cartaz A3', category: CATEGORY });
    await insertProduct({ name: 'Banner grande', category: OTHER_CATEGORY });

    const { body } = await get(LIST_PATH);

    expect(asList(body)).toHaveLength(2);
  });

  it('answers an empty list, not an error, for a category that matches nothing', async () => {
    await insertProduct({ name: 'Cartaz A3', category: CATEGORY });

    const { status, body } = await get(`${LIST_PATH}?category=nao-existe`);

    expect(status).toBe(200);
    expect(body).toEqual([]);
  });

  it('does not reveal an unpublished product in the requested category', async () => {
    await insertProduct({ name: 'Rascunho', category: CATEGORY, published: false });

    const { body } = await get(`${LIST_PATH}?category=${CATEGORY}`);

    expect(body).toEqual([]);
  });
});

describe('A product is retrieved by its identifier', () => {
  it('retrieves a published product', async () => {
    const { id } = await insertProduct({ name: 'Cartaz A3' });

    const { status, body } = await get(`${LIST_PATH}/${id}`);

    expect(status).toBe(200);
    expect(asObject(body).name).toBe('Cartaz A3');
  });

  it('answers 404 for an identifier belonging to no product', async () => {
    const { status } = await get(`${LIST_PATH}/${ABSENT_ID}`);

    expect(status).toBe(404);
  });

  it('answers 400 for a malformed identifier', async () => {
    const { status } = await get(`${LIST_PATH}/${MALFORMED_ID}`);

    expect(status).toBe(400);
  });
});
