import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { hash } from 'argon2';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap';
import { SESSION_COOKIE_NAME } from '../../src/modules/auth/cookie';
import { PrismaService } from '../../src/prisma/prisma.service';

/**
 * The admin product API over HTTP: one scenario per scenario in
 * `specs/product-management/spec.md`, plus the `admin-auth` scenarios that name a write route.
 *
 * Booted and spoken to over a socket, like the catalog's spec, because most of what is asserted
 * here is a property of the wiring rather than of a method: that the ten fields survive
 * serialization and no eleventh joins them, that `POST` answers `201` without being told to, that
 * `ParseUUIDPipe` refuses a malformed identifier *before* a handler runs, and that a rejected body
 * leaves the database untouched.
 *
 * ## Two surfaces, one file
 *
 * Several requirements are about the *relationship* between the two surfaces — a product created
 * unpublished is absent from the public catalogue, a patch that publishes one makes it appear.
 * Nothing but this tier can observe both, so the public routes are requested from here as well.
 * The closing section walks one product through its whole life, which is that relationship observed
 * as a sequence rather than one scenario at a time.
 *
 * ## One sign-in
 *
 * The file signs in **once**, in `beforeAll`, and reuses that cookie everywhere; the login route is
 * rate-limited per application instance, and every test here shares one. The `429` itself is
 * asserted in `admin-login-throttle.spec.ts`, which boots an application of its own.
 */

const ADMIN_USERNAME = 'integration-admin';
const ADMIN_PASSWORD = 'integration-tier-password';

/**
 * The argon2 cost this file's own hash is written with, far below the production defaults.
 *
 * `verify` reads the cost out of the hash it is handed, so this makes the one sign-in here cheap
 * without changing what is being tested: these tests are about what the routes do with a session,
 * not about how long argon2 takes.
 */
const TEST_HASH_OPTIONS = { memoryCost: 1024, timeCost: 1 } as const;

const LIST_PATH = '/api/admin/products';
const PUBLIC_LIST_PATH = '/api/public/products';

/** The ten fields the `product-management` spec names, in the order `Object.keys` sorts them. */
const ADMIN_KEYS = [
  'category',
  'createdAt',
  'description',
  'id',
  'name',
  'photoUrl',
  'price',
  'published',
  'quantity',
  'updatedAt',
];

const ABSENT_ID = '00000000-0000-0000-0000-000000000000';
const MALFORMED_ID = 'nao-e-um-identificador';

const CATEGORY = 'Cartazes';

/**
 * A body that satisfies `CreateProductDto`, so every rejection test below can vary one thing
 * about it — which is what makes each failure attributable to the field it changed.
 */
const VALID_BODY = {
  name: 'Cartaz A3',
  price: '12.50',
  quantity: 5,
  category: CATEGORY,
};

interface Fetched {
  status: number;
  setCookie: string[];
  body: unknown;
}

let app: INestApplication;
let baseUrl: string;
let prisma: PrismaService;
let sessionHeader: string;

async function request(
  path: string,
  init: RequestInit = {},
  authenticated = true,
): Promise<Fetched> {
  const headers: Record<string, string> = authenticated
    ? { cookie: sessionHeader, ...(init.headers as Record<string, string> | undefined) }
    : ((init.headers as Record<string, string> | undefined) ?? {});

  const response = await fetch(`${baseUrl}${path}`, { ...init, headers });
  const text = await response.text();

  return {
    status: response.status,
    setCookie: response.headers.getSetCookie(),
    body: text === '' ? null : parseJsonOrText(text),
  };
}

function parseJsonOrText(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** An authenticated `GET`, which is what most of the reads below are. */
function adminGet(path: string): Promise<Fetched> {
  return request(path);
}

/** An unauthenticated `GET`, for the public half of a cross-surface assertion. */
function publicGet(path: string): Promise<Fetched> {
  return request(path, {}, false);
}

function adminWrite(
  method: 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<Fetched> {
  if (method === 'DELETE') {
    return request(path, { method });
  }

  return request(path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function asObject(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new Error(`Expected a JSON object, received ${JSON.stringify(body)}`);
  }

  return body as Record<string, unknown>;
}

function asList(body: unknown): Record<string, unknown>[] {
  if (!Array.isArray(body)) {
    throw new Error(`Expected a JSON array, received ${JSON.stringify(body)}`);
  }

  return body.map((entry) => asObject(entry));
}

/** The names in the admin list, in the order the API returned them. */
async function listedNames(): Promise<unknown[]> {
  const { body } = await adminGet(LIST_PATH);

  return asList(body).map((product) => product.name);
}

/**
 * The identifier out of a response body, so a test can address what it just created.
 *
 * Narrowed rather than asserted: the routes below build a path out of this value, and an
 * `undefined` here would produce a request to `/api/admin/products/undefined` whose `400` would
 * read as the route being broken.
 */
function createdId(body: unknown): string {
  const id = asObject(body).id;

  if (typeof id !== 'string') {
    throw new Error(`Expected a product with a string id, received ${JSON.stringify(body)}`);
  }

  return id;
}

/** Stores a row directly, for the tests that need one to exist before a request is made. */
function insertProduct(
  name: string,
  { published = true, category = CATEGORY } = {},
): Promise<{ id: string }> {
  return prisma.product.create({
    data: { name, category, published, price: '12.50', quantity: 5 },
    select: { id: true },
  });
}

beforeAll(async () => {
  app = await NestFactory.create(AppModule, { logger: false });
  configureApp(app);
  await app.listen(0);

  const { port } = app.getHttpServer().address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${port}`;

  prisma = app.get(PrismaService);

  const passwordHash = await hash(ADMIN_PASSWORD, TEST_HASH_OPTIONS);

  // Rewritten rather than left alone: a row from an earlier run may hold a hash of a password this
  // file does not know, and a test that signs in has to know it.
  await prisma.user.upsert({
    where: { username: ADMIN_USERNAME },
    update: { passwordHash, tokenVersion: 0 },
    create: { username: ADMIN_USERNAME, passwordHash },
  });

  const login = await request(
    '/api/admin/auth/login',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: ADMIN_USERNAME, password: ADMIN_PASSWORD }),
    },
    false,
  );

  // Asserted here so that a broken sign-in reads as one failing setup step rather than as every
  // test in the file failing for its own unrelated-looking reason.
  expect(login.status).toBe(200);

  const setCookie = login.setCookie.find((value) => value.startsWith(`${SESSION_COOKIE_NAME}=`));

  if (setCookie == null) {
    throw new Error('Signing in set no session cookie');
  }

  const token = setCookie.slice(SESSION_COOKIE_NAME.length + 1).split(';')[0] as string;
  sessionHeader = `${SESSION_COOKIE_NAME}=${token}`;
});

afterAll(async () => {
  await app.close();
});

beforeEach(async () => {
  await prisma.product.deleteMany();
});

describe('The admin product response names exactly the fields it returns', () => {
  it('returns exactly the ten fields for each listed product', async () => {
    await insertProduct('Cartaz A3');

    const { body } = await adminGet(LIST_PATH);

    expect(Object.keys(asList(body)[0] ?? {}).sort()).toEqual(ADMIN_KEYS);
  });

  it('returns exactly the ten fields for a retrieved product', async () => {
    const { id } = await insertProduct('Cartaz A3');

    const { body } = await adminGet(`${LIST_PATH}/${id}`);

    expect(Object.keys(asObject(body)).sort()).toEqual(ADMIN_KEYS);
  });

  it('returns exactly the ten fields for a created product', async () => {
    const { body } = await adminWrite('POST', LIST_PATH, VALID_BODY);

    expect(Object.keys(asObject(body)).sort()).toEqual(ADMIN_KEYS);
  });

  it('keeps the three admin-only fields off the public surface', async () => {
    const { status, body } = await adminWrite('POST', LIST_PATH, VALID_BODY);
    expect(status).toBe(201);
    await adminWrite('PATCH', `${LIST_PATH}/${asObject(body).id}`, { published: true });

    const { body: publicBody } = await publicGet(PUBLIC_LIST_PATH);
    const serialized = JSON.stringify(publicBody);

    // The public whitelist is asserted field by field in `products.spec.ts`; what is asserted here
    // is the thing only this file can see — that the two surfaces disagree about the same row.
    expect(serialized).not.toContain('published');
    expect(serialized).not.toContain('createdAt');
    expect(serialized).not.toContain('updatedAt');
  });
});

describe('The admin sees every product, published or not', () => {
  it('lists an unpublished product', async () => {
    await insertProduct('Rascunho', { published: false });

    const { status, body } = await adminGet(LIST_PATH);

    expect(status).toBe(200);
    expect(asList(body).map((product) => product.name)).toEqual(['Rascunho']);
  });

  it('hides nothing, while the public list of the same database hides the draft', async () => {
    await insertProduct('Cartaz A3');
    await insertProduct('Rascunho', { published: false });

    expect(await listedNames()).toEqual(['Cartaz A3', 'Rascunho']);

    const { body } = await publicGet(PUBLIC_LIST_PATH);
    expect(asList(body).map((product) => product.name)).toEqual(['Cartaz A3']);
  });

  it('orders the list by name ascending', async () => {
    await insertProduct('Zebra');
    await insertProduct('Abelha');
    await insertProduct('Mouse');

    expect(await listedNames()).toEqual(['Abelha', 'Mouse', 'Zebra']);
  });

  it('answers an empty catalogue with 200 and an empty list', async () => {
    const { status, body } = await adminGet(LIST_PATH);

    expect(status).toBe(200);
    expect(body).toEqual([]);
  });

  it('retrieves an unpublished product by its identifier, which the public route refuses', async () => {
    const { id } = await insertProduct('Rascunho', { published: false });

    const admin = await adminGet(`${LIST_PATH}/${id}`);
    const publicRead = await publicGet(`${PUBLIC_LIST_PATH}/${id}`);

    expect(admin.status).toBe(200);
    expect(publicRead.status).toBe(404);
  });
});

describe('A product can be registered', () => {
  it('answers 201 with the created product', async () => {
    const { status, body } = await adminWrite('POST', LIST_PATH, VALID_BODY);

    expect(status).toBe(201);
    expect(asObject(body)).toMatchObject({
      name: 'Cartaz A3',
      category: CATEGORY,
      price: '12.50',
      quantity: 5,
    });
  });

  it('lists the created product afterwards', async () => {
    await adminWrite('POST', LIST_PATH, VALID_BODY);

    expect(await listedNames()).toEqual(['Cartaz A3']);
  });

  it('creates it unpublished when the body omits the publication state', async () => {
    const { body } = await adminWrite('POST', LIST_PATH, VALID_BODY);

    // Registering a product must never publish it as a side effect, so the default is a draft
    // rather than the column's opposite.
    expect(asObject(body).published).toBe(false);
  });

  it('creates it published when the body asks for it', async () => {
    const { body } = await adminWrite('POST', LIST_PATH, { ...VALID_BODY, published: true });

    expect(asObject(body).published).toBe(true);
  });

  it('leaves a created unpublished product out of the public catalogue', async () => {
    await adminWrite('POST', LIST_PATH, VALID_BODY);

    const { body } = await publicGet(PUBLIC_LIST_PATH);

    expect(body).toEqual([]);
  });

  it('stores an absent description and photo as nulls rather than omitting them', async () => {
    const { body } = await adminWrite('POST', LIST_PATH, VALID_BODY);

    expect(asObject(body)).toMatchObject({ description: null, photoUrl: null });
  });

  it('stores the description and photo a body carries', async () => {
    const { body } = await adminWrite('POST', LIST_PATH, {
      ...VALID_BODY,
      description: 'Papel couché 300g.',
      photoUrl: 'https://example.test/cartaz.jpg',
    });

    expect(asObject(body)).toMatchObject({
      description: 'Papel couché 300g.',
      photoUrl: 'https://example.test/cartaz.jpg',
    });
  });
});

describe('A product can be changed', () => {
  it('applies the field that was sent', async () => {
    const { id } = await insertProduct('Cartaz A3');

    const { status, body } = await adminWrite('PATCH', `${LIST_PATH}/${id}`, {
      name: 'Cartaz A2',
    });

    expect(status).toBe(200);
    expect(asObject(body).name).toBe('Cartaz A2');
  });

  it('leaves every field the body did not name exactly as it was', async () => {
    const { id } = await insertProduct('Cartaz A3');

    const { body } = await adminWrite('PATCH', `${LIST_PATH}/${id}`, { name: 'Cartaz A2' });
    const product = asObject(body);

    expect(product).toMatchObject({
      price: '12.50',
      quantity: 5,
      category: CATEGORY,
      published: true,
      description: null,
      photoUrl: null,
    });
  });

  it('applies a quantity of zero, which is a real stock count', async () => {
    const { id } = await insertProduct('Cartaz A3');

    const { body } = await adminWrite('PATCH', `${LIST_PATH}/${id}`, { quantity: 0 });

    // The reason the service tests presence with `!== undefined`: a falsy check would read this as
    // "the caller said nothing" and leave the old count in place.
    expect(asObject(body).quantity).toBe(0);
  });

  it('clears a description when the body sends null for it', async () => {
    const { id } = await prisma.product.create({
      data: { ...VALID_BODY, description: 'Papel couché 300g.', published: true },
      select: { id: true },
    });

    const { body } = await adminWrite('PATCH', `${LIST_PATH}/${id}`, { description: null });

    // `null` clears; absent leaves alone. The two are distinguishable here only because the
    // previous value was not null to begin with.
    expect(asObject(body).description).toBeNull();
  });

  it('changes the publication state through the update route', async () => {
    const { id } = await insertProduct('Rascunho', { published: false });

    const { status, body } = await adminWrite('PATCH', `${LIST_PATH}/${id}`, {
      published: true,
    });

    expect(status).toBe(200);
    expect(asObject(body).published).toBe(true);
  });

  it('returns the price character for character as it was set', async () => {
    const { id } = await insertProduct('Cartaz A3');

    await adminWrite('PATCH', `${LIST_PATH}/${id}`, { price: '12345678.99' });
    const { body } = await adminGet(`${LIST_PATH}/${id}`);

    expect(asObject(body).price).toBe('12345678.99');
  });

  it('answers 404 for a well-formed identifier belonging to no product', async () => {
    const { status } = await adminWrite('PATCH', `${LIST_PATH}/${ABSENT_ID}`, { name: 'Cartaz' });

    expect(status).toBe(404);
  });

  it('answers 400 for a malformed identifier rather than looking one up', async () => {
    const { status } = await adminWrite('PATCH', `${LIST_PATH}/${MALFORMED_ID}`, {
      name: 'Cartaz',
    });

    // `ParseUUIDPipe` runs before the handler, so there is no lookup to answer `404` about: a
    // malformed identifier is a bad request, and the two outcomes are distinguishable here.
    expect(status).toBe(400);
  });
});

describe('A product can be removed', () => {
  it('answers with a success status and the row that was removed', async () => {
    const { id } = await insertProduct('Cartaz A3');

    const { status, body } = await adminWrite('DELETE', `${LIST_PATH}/${id}`);

    expect(status).toBe(200);
    expect(asObject(body)).toMatchObject({ id, name: 'Cartaz A3' });
  });

  it('no longer lists the removed product', async () => {
    const { id } = await insertProduct('Cartaz A3');

    await adminWrite('DELETE', `${LIST_PATH}/${id}`);

    expect(await listedNames()).toEqual([]);
  });

  it('removes a draft, which the public surface never saw', async () => {
    const { id } = await insertProduct('Rascunho', { published: false });

    const { status } = await adminWrite('DELETE', `${LIST_PATH}/${id}`);

    expect(status).toBe(200);
  });

  it('answers 404 for a well-formed identifier belonging to no product', async () => {
    const { status } = await adminWrite('DELETE', `${LIST_PATH}/${ABSENT_ID}`);

    expect(status).toBe(404);
  });

  it('answers 404 when the same product is removed twice', async () => {
    const { id } = await insertProduct('Cartaz A3');

    await adminWrite('DELETE', `${LIST_PATH}/${id}`);
    const second = await adminWrite('DELETE', `${LIST_PATH}/${id}`);

    // A hard delete leaves nothing behind, so the second attempt is a genuine not-found rather
    // than a success that reports nothing changed.
    expect(second.status).toBe(404);
  });
});

describe('Every write is validated before it is applied', () => {
  it.each([
    ['no name', { ...VALID_BODY, name: undefined }],
    ['an empty name', { ...VALID_BODY, name: '' }],
    ['no price', { ...VALID_BODY, price: undefined }],
    ['a price with three fraction digits', { ...VALID_BODY, price: '12.555' }],
    ['a price using a comma', { ...VALID_BODY, price: '12,50' }],
    ['a price as a JSON number', { ...VALID_BODY, price: 12.5 }],
    ['no quantity', { ...VALID_BODY, quantity: undefined }],
    ['a negative quantity', { ...VALID_BODY, quantity: -1 }],
    ['a fractional quantity', { ...VALID_BODY, quantity: 2.5 }],
    ['a quantity as a string', { ...VALID_BODY, quantity: '5' }],
    ['no category', { ...VALID_BODY, category: undefined }],
    ['a field the contract does not name', { ...VALID_BODY, cost: '4.00' }],
  ])('refuses %s on creation with 400', async (_description, body) => {
    const { status } = await adminWrite('POST', LIST_PATH, body);

    expect(status).toBe(400);
  });

  it.each([
    ['no name', { ...VALID_BODY, name: undefined }],
    ['a negative quantity', { ...VALID_BODY, quantity: -1 }],
    ['a fractional quantity', { ...VALID_BODY, quantity: 2.5 }],
    ['a malformed price', { ...VALID_BODY, price: '12.555' }],
    ['a field the contract does not name', { ...VALID_BODY, margin: '4.00' }],
  ])('refuses %s on creation and changes nothing', async (_description, body) => {
    const { status } = await adminWrite('POST', LIST_PATH, body);

    expect(status).toBe(400);
    // The refusal has to be observable as an *absence* of a write, not merely as a status code: a
    // pipe that rejected the response while the row was already stored would pass the test above.
    expect(await listedNames()).toEqual([]);
  });

  it.each([
    ['a name of null', { name: null }],
    ['a price of null', { price: null }],
    ['a quantity of null', { quantity: null }],
    ['a malformed price', { price: '12.555' }],
    ['a negative quantity', { quantity: -1 }],
    ['a field the contract does not name', { cost: '4.00' }],
  ])('refuses %s on update with 400 and changes nothing', async (_description, changes) => {
    const { id } = await insertProduct('Cartaz A3');

    const { status } = await adminWrite('PATCH', `${LIST_PATH}/${id}`, changes);

    expect(status).toBe(400);
    // `null` on a non-nullable field is the case `@ValidateIf(isAbsent)` exists for: accepted, it
    // would reach Prisma as `name: null` and answer `500` from a constraint rather than `400`.
    expect(await listedNames()).toEqual(['Cartaz A3']);
  });

  it('leaves an existing product untouched when a creation is refused', async () => {
    await insertProduct('Cartaz A3');

    await adminWrite('POST', LIST_PATH, { ...VALID_BODY, name: '' });

    expect(await listedNames()).toEqual(['Cartaz A3']);
  });

  it('refuses a body that is not JSON at all', async () => {
    const { status } = await request(LIST_PATH, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: 'nao-e-json',
    });

    expect(status).toBe(400);
  });
});

describe('Price is stored data and is never computed', () => {
  it('returns a stored 12.50 as the string "12.50"', async () => {
    await insertProduct('Cartaz A3');

    const { body } = await adminGet(LIST_PATH);

    expect(asList(body)[0]?.price).toBe('12.50');
  });

  it('adds no monetary field other than the stored price', async () => {
    await insertProduct('Cartaz A3');

    const { body } = await adminGet(LIST_PATH);
    const monetary = Object.keys(asList(body)[0] ?? {}).filter((key) =>
      /price|cost|total|discount|amount|margin/i.test(key),
    );

    expect(monetary).toEqual(['price']);
  });
});

describe('A product walks across both surfaces', () => {
  /**
   * The same product through its whole life, asserted on both surfaces at each step.
   *
   * The scenarios above each check one step and the part of the state it changes; this is the
   * sequence, and it is here because the sequence is what the shop owner actually does and the only
   * thing that can catch a *transition* that is right on the surface that was written and wrong on
   * the one nobody re-checked.
   *
   * One product, created through the admin route rather than inserted, so the walk starts where a
   * real one does.
   */
  it('is created as a draft, published, unpublished and removed', async () => {
    const created = await adminWrite('POST', LIST_PATH, VALID_BODY);
    const id = createdId(created.body);

    expect(created.status).toBe(201);

    // A draft is in the admin list and nowhere else — not in the public list, and not at its own
    // address either, where a visitor cannot tell it apart from one that does not exist.
    expect(await listedNames()).toEqual(['Cartaz A3']);
    expect((await publicGet(PUBLIC_LIST_PATH)).body).toEqual([]);
    expect((await publicGet(`${PUBLIC_LIST_PATH}/${id}`)).status).toBe(404);

    // Publishing is what puts it in front of visitors, and it is the update route that does it.
    await adminWrite('PATCH', `${LIST_PATH}/${id}`, { published: true });

    expect((await publicGet(PUBLIC_LIST_PATH)).body).toMatchObject([{ name: 'Cartaz A3' }]);
    expect((await publicGet(`${PUBLIC_LIST_PATH}/${id}`)).status).toBe(200);

    // Unpublishing takes it away again, and the address that answered `200` a moment ago is now a
    // `404` — the same answer a visitor gets for an identifier that never existed.
    await adminWrite('PATCH', `${LIST_PATH}/${id}`, { published: false });

    expect((await publicGet(PUBLIC_LIST_PATH)).body).toEqual([]);
    expect((await publicGet(`${PUBLIC_LIST_PATH}/${id}`)).status).toBe(404);

    // Removing it ends the walk with the same two answers, so the last state and the second state
    // are indistinguishable to a visitor, which is the point of a hard delete (design D11).
    await adminWrite('DELETE', `${LIST_PATH}/${id}`);

    expect(await listedNames()).toEqual([]);
    expect((await publicGet(PUBLIC_LIST_PATH)).body).toEqual([]);
    expect((await publicGet(`${PUBLIC_LIST_PATH}/${id}`)).status).toBe(404);
  });

  it('gives a visitor the same answer for an unpublished product and one that never existed', async () => {
    const draft = await adminWrite('POST', LIST_PATH, VALID_BODY);
    const id = createdId(draft.body);

    const unpublished = await publicGet(`${PUBLIC_LIST_PATH}/${id}`);
    const missing = await publicGet(`${PUBLIC_LIST_PATH}/${ABSENT_ID}`);

    // Both surfaces are compared rather than each being asserted against a literal, because the
    // requirement is that they are *the same* — a difference in body would tell a visitor which
    // identifiers name a draft.
    expect(unpublished.status).toBe(missing.status);
    expect(unpublished.body).toEqual(missing.body);
  });
});
