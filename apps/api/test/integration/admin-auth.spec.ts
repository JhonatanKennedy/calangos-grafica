import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { hash } from 'argon2';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap';
import { AuthModule } from '../../src/modules/auth/auth.module';
import { LOGIN_THROTTLE_LIMIT } from '../../src/modules/auth/auth.controller';
import { SESSION_COOKIE_NAME } from '../../src/modules/auth/cookie';
import { ADMIN_ROUTE_PREFIX } from '../../src/modules/auth/http';
import { TOKEN_VERSION_CLAIM } from '../../src/modules/auth/session-token';
import { PrismaService } from '../../src/prisma/prisma.service';

/**
 * The admin boundary over HTTP: one scenario per scenario in `specs/admin-auth/spec.md`.
 *
 * The application is booted for real and spoken to over a socket, which is the only way to test
 * most of what these requirements are about — whether a cookie comes back with the right
 * attributes, whether a request with no session is refused *before* a handler runs, whether a path
 * that matches no route is refused at all. None of those are properties of a method; they are
 * properties of the wiring, and the wiring is what this file exercises.
 *
 * ## The sign-in budget
 *
 * This file makes a deliberately small number of HTTP sign-ins: **one** in `beforeAll`, plus the
 * two refusal attempts. The login route is rate-limited to `LOGIN_THROTTLE_LIMIT` requests per
 * minute per caller, and that counter belongs to the application instance — which every test in
 * this file shares. A test that needs a session therefore reuses the one signed in above rather
 * than signing in again, and the `signIn` helper throws a message naming the limit if the budget
 * is ever used up, so the next person to add a test here is told what happened instead of chasing
 * a `429` that looks like a broken login.
 *
 * The `429` behaviour itself is asserted in `admin-login-throttle.spec.ts`, which boots an
 * application of its own so that its counter starts empty.
 */

const ADMIN_USERNAME = 'integration-admin';
const ADMIN_PASSWORD = 'integration-tier-password';
const WRONG_PASSWORD = 'not-the-password';
const UNKNOWN_USERNAME = 'no-such-account';

const LOGIN_PATH = '/api/admin/auth/login';
const SESSION_PATH = '/api/admin/auth/me';
const ADMIN_PRODUCT_PATH = '/api/admin/products';
const UNMATCHED_ADMIN_PATH = '/api/admin/nao-existe-esta-rota';

const ABSENT_ID = '00000000-0000-0000-0000-000000000000';

/**
 * The argon2 cost this file's own hash is written with, far below the production defaults.
 *
 * `verify` reads the cost out of the hash it is handed, so this makes every sign-in here cheap
 * without changing what is being tested: these tests are about whether a correct password is
 * accepted and an incorrect one refused, not about how long argon2 takes. The production cost
 * would add a few hundred milliseconds to each of them.
 */
const TEST_HASH_OPTIONS = { memoryCost: 1024, timeCost: 1 } as const;

interface Fetched {
  status: number;
  setCookie: string[];
  body: unknown;
}

let app: INestApplication;
let baseUrl: string;
let prisma: PrismaService;

/** The account's identifier, needed to forge a token that names a real row. */
let adminUserId: string;

/** The JWT signed in once in `beforeAll`, and the `Cookie` header a browser would send back. */
let sessionToken: string;
let sessionHeader: string;

/** What that sign-in answered, so the cookie it set is described rather than fetched again. */
let signInResponse: Fetched;

async function request(path: string, init: RequestInit = {}): Promise<Fetched> {
  const response = await fetch(`${baseUrl}${path}`, init);
  const text = await response.text();

  return {
    status: response.status,
    setCookie: response.headers.getSetCookie(),
    // Every refusal in this API is JSON, but a body is not guaranteed to be — so it is parsed
    // when it parses and left as text otherwise rather than assumed either way.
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

function postJson(
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<Fetched> {
  return request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

/**
 * Signs in over HTTP, refusing to let a rate limit masquerade as a failed sign-in.
 *
 * Without this the symptom of exceeding the file's budget is a `429` where a test expected `200`,
 * and the cause — a policy this file does not otherwise mention — is invisible. Naming it here is
 * the difference between a five-second fix and an afternoon.
 */
async function signIn(username: string, password: string): Promise<Fetched> {
  const response = await postJson(LOGIN_PATH, { username, password });

  if (response.status === 429) {
    throw new Error(
      `Sign-in was rate-limited. A test file may make ${LOGIN_THROTTLE_LIMIT} sign-in requests per ` +
        'minute, because the application instance it shares keeps one counter for the login route. ' +
        'A test that needs a session should reuse the one signed in during `beforeAll`.',
    );
  }

  return response;
}

/** The one `Set-Cookie` header that names the session cookie, or a failure explaining its absence. */
function sessionCookieOf(response: Fetched): string {
  const setCookie = response.setCookie.find((value) => value.startsWith(`${SESSION_COOKIE_NAME}=`));

  if (setCookie == null) {
    throw new Error(
      `No ${SESSION_COOKIE_NAME} cookie was set: ${JSON.stringify(response.setCookie)}`,
    );
  }

  return setCookie;
}

/**
 * A cookie header's attributes, without the name and value it starts with.
 *
 * Split rather than matched with a regex so that `Path=/api/admin` can be compared for equality:
 * a `toContain('Path=/api/admin')` would pass for `Path=/api/adminfoo`, and this attribute is the
 * one that keeps the session off the public surface — the last place to accept a loose assertion.
 */
function attributesOf(setCookie: string): string[] {
  return setCookie
    .split(';')
    .slice(1)
    .map((attribute) => attribute.trim());
}

function attributeValue(attributes: string[], name: string): string | undefined {
  return attributes.find((attribute) => attribute.startsWith(`${name}=`))?.slice(name.length + 1);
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

  const passwordHash = await hash(ADMIN_PASSWORD, TEST_HASH_OPTIONS);

  // Unlike the seed, this *does* rewrite the hash: a row left over from an earlier run may hold a
  // hash of a password this file does not know, and a test that signs in has to know it.
  const user = await prisma.user.upsert({
    where: { username: ADMIN_USERNAME },
    update: { passwordHash, tokenVersion: 0 },
    create: { username: ADMIN_USERNAME, passwordHash },
  });

  adminUserId = user.id;

  signInResponse = await signIn(ADMIN_USERNAME, ADMIN_PASSWORD);

  // Asserted here rather than left to the tests below, so that a broken sign-in reads as one
  // failing setup step instead of as a dozen unrelated failures.
  expect(signInResponse.status).toBe(200);

  sessionToken = sessionCookieOf(signInResponse)
    .slice(SESSION_COOKIE_NAME.length + 1)
    .split(';')[0] as string;
  sessionHeader = `${SESSION_COOKIE_NAME}=${sessionToken}`;
});

afterAll(async () => {
  await app.close();
});

beforeEach(async () => {
  await prisma.product.deleteMany();
});

describe('Every admin route requires a valid session', () => {
  it('refuses the admin product list with no cookie', async () => {
    const response = await request(ADMIN_PRODUCT_PATH);

    expect(response.status).toBe(401);
  });

  it('returns a refusal body rather than product data', async () => {
    const response = await request(ADMIN_PRODUCT_PATH);

    expect(asObject(response.body)).toMatchObject({ statusCode: 401 });
  });

  it('refuses a cookie signed with a key this server does not hold', async () => {
    // Signed *correctly*, by the JWT rules, and naming a real account — so the signature is the
    // only thing wrong with it. A guard that trusted a payload without verifying it would accept
    // this, which is the failure this test exists to catch.
    const forged = await new JwtService({
      secret: 'a-key-this-server-never-issued-with',
    }).signAsync({ sub: adminUserId, [TOKEN_VERSION_CLAIM]: 0 });

    const response = await request(ADMIN_PRODUCT_PATH, {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${forged}` },
    });

    expect(response.status).toBe(401);
  });

  it('refuses a cookie value that is not a token at all', async () => {
    const response = await request(ADMIN_PRODUCT_PATH, {
      headers: { cookie: `${SESSION_COOKIE_NAME}=nao-e-um-token` },
    });

    expect(response.status).toBe(401);
  });

  it('refuses a session signed by this server that names an account which does not exist', async () => {
    // Signed by the application's own `JwtService`, so this token would verify — and would have
    // been issued to nobody. The account lookup is what refuses it.
    const orphan = await app
      .select(AuthModule)
      .get(JwtService)
      .signAsync({ sub: ABSENT_ID, [TOKEN_VERSION_CLAIM]: 0 });

    const response = await request(ADMIN_PRODUCT_PATH, {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${orphan}` },
    });

    expect(response.status).toBe(401);
  });

  it('refuses a path under the prefix that matches no route', async () => {
    const response = await request(UNMATCHED_ADMIN_PATH);

    expect(response.status).toBe(401);
  });

  it('answers 404 for a path that matches no route once a session is held', async () => {
    // The two answers being different is the point: an authenticated caller is told the truth,
    // and an unauthenticated one is not told which admin routes exist.
    const response = await request(UNMATCHED_ADMIN_PATH, { headers: { cookie: sessionHeader } });

    expect(response.status).toBe(404);
  });

  it('changes nothing when a write is refused', async () => {
    await prisma.product.create({
      data: { name: 'Cartaz existente', category: 'Cartazes', price: '12.50', quantity: 1 },
    });

    const before = await prisma.product.findMany({ orderBy: { name: 'asc' } });

    const response = await postJson(ADMIN_PRODUCT_PATH, {
      name: 'Nunca gravado',
      category: 'Cartazes',
      price: '99.99',
      quantity: 3,
    });

    expect(response.status).toBe(401);

    // The guard runs before the handler, so this is a property of where the check sits rather
    // than of the handler being careful — which is exactly what the assertion holds.
    const after = await prisma.product.findMany({ orderBy: { name: 'asc' } });
    expect(after).toEqual(before);
  });
});

describe('The session is a token in a cookie scoped to the admin prefix', () => {
  it('sets a token cookie on a successful sign-in', () => {
    expect(sessionCookieOf(signInResponse)).toMatch(new RegExp(`^${SESSION_COOKIE_NAME}=[^;]+`));
  });

  it('sets the cookie HttpOnly, Secure and SameSite=Lax', () => {
    const attributes = attributesOf(sessionCookieOf(signInResponse));

    expect(attributes).toContain('HttpOnly');
    expect(attributes).toContain('Secure');
    expect(attributes).toContain('SameSite=Lax');
  });

  it('scopes the cookie to the admin prefix and not to the whole site', () => {
    // `Path` is doing real work rather than being decoration: it is what keeps the session cookie
    // from being sent to `/api/public` at all. A `Path=/` would pass every other test here.
    const attributes = attributesOf(sessionCookieOf(signInResponse));

    expect(attributeValue(attributes, 'Path')).toBe(ADMIN_ROUTE_PREFIX);
  });

  it('returns no token in the body', () => {
    const body = JSON.stringify(signInResponse.body);

    expect(body).not.toContain(sessionToken);
    // The JWT's payload segment, in case the response serialized the claims rather than the token.
    expect(body).not.toContain(sessionToken.split('.')[1] as string);
    expect(Object.keys(asObject(signInResponse.body))).toEqual(['username']);
  });
});

describe('Credentials are verified without revealing which part was wrong', () => {
  it('refuses a wrong password and sets no cookie', async () => {
    const response = await signIn(ADMIN_USERNAME, WRONG_PASSWORD);

    expect(response.status).toBe(401);
    expect(response.setCookie).toEqual([]);
  });

  it('refuses an unknown username with the same status and the same body', async () => {
    const wrongPassword = await signIn(ADMIN_USERNAME, WRONG_PASSWORD);
    const unknownUsername = await signIn(UNKNOWN_USERNAME, WRONG_PASSWORD);

    expect(unknownUsername.status).toBe(wrongPassword.status);
    expect(unknownUsername.body).toEqual(wrongPassword.body);
  });

  it('reports no password material on either route', async () => {
    const session = await request(SESSION_PATH, { headers: { cookie: sessionHeader } });

    expect(JSON.stringify(signInResponse.body)).not.toContain('passwordHash');
    expect(JSON.stringify(session.body)).not.toContain('passwordHash');
    expect(JSON.stringify(session.body)).not.toContain(ADMIN_PASSWORD);
  });
});

describe('A session stops being accepted when the account has a different token version', () => {
  it('accepts a session while the stored version matches', async () => {
    const response = await request(SESSION_PATH, { headers: { cookie: sessionHeader } });

    expect(response.status).toBe(200);
  });

  it('rejects a session that worked a moment earlier once the stored version is incremented', async () => {
    const before = await request(SESSION_PATH, { headers: { cookie: sessionHeader } });
    expect(before.status).toBe(200);

    try {
      await prisma.user.update({
        where: { id: adminUserId },
        data: { tokenVersion: { increment: 1 } },
      });

      const after = await request(SESSION_PATH, { headers: { cookie: sessionHeader } });

      expect(after.status).toBe(401);
    } finally {
      // Restored whatever happened above, because the version is shared state: every other test
      // in this file — and every test in the files that run after it — holds a session signed
      // against the previous value. Leaking the increment would fail them from a distance.
      await prisma.user.update({
        where: { id: adminUserId },
        data: { tokenVersion: { decrement: 1 } },
      });
    }
  });

  it('accepts the session again once the stored version is put back', async () => {
    const response = await request(SESSION_PATH, { headers: { cookie: sessionHeader } });

    expect(response.status).toBe(200);
  });
});

describe('The signed-in account can be asked about without a body', () => {
  it('reports the signed-in account', async () => {
    const response = await request(SESSION_PATH, { headers: { cookie: sessionHeader } });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ username: ADMIN_USERNAME });
  });

  it('names exactly one field, and it is the username', async () => {
    const response = await request(SESSION_PATH, { headers: { cookie: sessionHeader } });

    expect(Object.keys(asObject(response.body))).toEqual(['username']);
  });

  it('answers 401 with no session', async () => {
    const response = await request(SESSION_PATH);

    expect(response.status).toBe(401);
  });
});
