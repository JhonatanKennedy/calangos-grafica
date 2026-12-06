import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap';
import { LOGIN_THROTTLE_LIMIT } from '../../src/modules/auth/auth.controller';

/**
 * The rate limit on sign-in, and the absence of one anywhere else.
 *
 * It has its own file because of how the limit is counted: the counter lives in the application
 * instance, so a file that shares one application shares one counter — and a test that has to
 * *exhaust* the limit cannot coexist with tests that need to sign in. Booting an application of
 * this file's own is what makes this suite independent, in `FIRST`'s sense, of every other one.
 *
 * Nothing here touches the database, so no account is needed: the requests are refused for their
 * credentials long before an account would matter, and the refusal being counted is the point.
 */

const LOGIN_PATH = '/api/admin/auth/login';
const PUBLIC_CATALOGUE_PATH = '/api/public/products';

const WRONG_CREDENTIALS = { username: 'quem-nao-existe', password: 'errada' };

/**
 * One more than the limit, which is the smallest number that can show the boundary from both
 * sides: the limit itself must be allowed, and the request after it must not.
 */
const ATTEMPTS_BEYOND_THE_LIMIT = LOGIN_THROTTLE_LIMIT + 1;

let app: INestApplication;
let baseUrl: string;

async function attemptSignIn(): Promise<number> {
  const response = await fetch(`${baseUrl}${LOGIN_PATH}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(WRONG_CREDENTIALS),
  });

  return response.status;
}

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

describe('Signing in is rate-limited', () => {
  it('allows the configured number of attempts and refuses the next one', async () => {
    const statuses: number[] = [];

    for (let attempt = 0; attempt < ATTEMPTS_BEYOND_THE_LIMIT; attempt += 1) {
      statuses.push(await attemptSignIn());
    }

    // A wrong password is a `401`; the boundary asserted here is that it is a `401` and not yet a
    // `429`. Without this half, a limit of zero would satisfy the test below.
    expect(statuses.slice(0, LOGIN_THROTTLE_LIMIT)).toEqual(
      new Array<number>(LOGIN_THROTTLE_LIMIT).fill(401),
    );

    expect(statuses.at(-1)).toBe(429);
  });
});

describe('The public catalogue is not rate-limited', () => {
  it('answers more requests than the sign-in limit allows', async () => {
    const statuses: number[] = [];

    for (let request = 0; request < ATTEMPTS_BEYOND_THE_LIMIT; request += 1) {
      const response = await fetch(`${baseUrl}${PUBLIC_CATALOGUE_PATH}`);
      statuses.push(response.status);
    }

    // The counter is per route, so this would pass even if the limit were global — which is why
    // the number of requests deliberately exceeds `LOGIN_THROTTLE_LIMIT` rather than matching it.
    expect(statuses.every((status) => status === 200)).toBe(true);
  });
});
