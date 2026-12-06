import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap';

/**
 * These assertions are about the bootstrap, not about a method: they would still pass if the
 * controller were correct but the global prefix were misspelled or the module unwired. That
 * is why the app is booted for real rather than constructed by hand, and why `configureApp`
 * is shared with `main.ts` instead of the prefix being restated here.
 */

const CATALOG_PATH = '/api/public/products';

/**
 * Paths on the guarded surface, which no unauthenticated caller may reach the far side of.
 *
 * These expected `404` until the auth guard landed, and `401` now. The change is the point of the
 * change rather than a detail of it: a caller without a session must not be able to tell a real
 * admin route from a path that matches nothing, and `404` on all of them was telling them that
 * these four exist. The bare prefix and its trailing-slash twin are both listed because they are
 * two paths to Express and one path to the guard.
 */
const ADMIN_PATHS = [
  '/api/admin',
  '/api/admin/',
  '/api/admin/products',
  '/api/admin/products/00000000-0000-0000-0000-000000000000',
];

const OK_RESPONSE = { status: 'ok', service: 'calangos-api' };

let app: INestApplication;
let baseUrl: string;

beforeAll(async () => {
  app = await NestFactory.create(AppModule, { logger: false });
  configureApp(app);
  await app.listen(0);

  const { port } = app.getHttpServer().address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  await app.close();
});

describe('the unauthenticated surface', () => {
  it('answers the health route with no cookie and no authorization header', async () => {
    const response = await fetch(`${baseUrl}/api/public/health`);

    expect(response.status).toBe(200);
  });

  it('returns exactly the health fields, and no product fields', async () => {
    const response = await fetch(`${baseUrl}/api/public/health`);

    expect(await response.json()).toEqual(OK_RESPONSE);
  });

  it('does not answer without the global prefix', async () => {
    const response = await fetch(`${baseUrl}/public/health`);

    expect(response.status).toBe(404);
  });

  it.each(ADMIN_PATHS)('refuses %s without a session', async (path) => {
    const response = await fetch(`${baseUrl}${path}`);

    expect(response.status).toBe(401);
  });

  it('sets no cookie on the catalog route', async () => {
    const response = await fetch(`${baseUrl}${CATALOG_PATH}`);

    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('accepts no writes on the catalog route', async () => {
    // Read through HTTP rather than through Prisma: with no request body and no handler this
    // only has to show that the catalog a later reader would *see* did not change, and going
    // through the route means the assertion is about the same view the visitor gets.
    const before = await fetch(`${baseUrl}${CATALOG_PATH}`).then((response) => response.json());

    const response = await fetch(`${baseUrl}${CATALOG_PATH}`, { method: 'POST' });

    expect(response.status).toBe(404);

    const after = await fetch(`${baseUrl}${CATALOG_PATH}`).then((catalogue) => catalogue.json());
    expect(after).toEqual(before);
  });
});
