import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { User } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminAuthGuard, UNAUTHENTICATED_ADMIN_ROUTES } from './auth.guard';
import { SESSION_COOKIE_NAME } from './cookie';
import type { GuardedRequest } from './http';
import { TOKEN_VERSION_CLAIM } from './session-token';
import { UsersRepository } from './users.repository';

const SECRET = 'unit-tier-signing-key';
const OTHER_SECRET = 'a-key-this-server-never-issued-with';
const TTL_SECONDS = 60 * 60;
const USER_ID = '8f1c2d3e-4a5b-4c6d-9e7f-8a9b0c1d2e3f';

const USER_ROW: User = {
  id: USER_ID,
  username: 'admin',
  passwordHash: '$argon2id$v=19$m=65536,p=4,t=3$not-used-by-the-guard',
  tokenVersion: 3,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
};

interface FakeUsersRepository {
  findByUsername: ReturnType<typeof vi.fn>;
  findById: ReturnType<typeof vi.fn>;
}

function fakeUsersRepository(): FakeUsersRepository {
  return { findByUsername: vi.fn(), findById: vi.fn() };
}

/**
 * Enough of an `ExecutionContext` for the guard, which reads one thing off it.
 *
 * The cast is at a framework boundary — the real object is Nest's own — and it is confined to
 * this one function so that every test below reads as the request it is describing rather than
 * as container plumbing.
 */
function contextFor(method: string, path: string, cookie?: string): ExecutionContext {
  const request: GuardedRequest = {
    method,
    path,
    headers: cookie == null ? {} : { cookie },
  };

  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

function cookieHeader(token: string): string {
  return `${SESSION_COOKIE_NAME}=${token}`;
}

let users: FakeUsersRepository;
let jwt: JwtService;
let guard: AdminAuthGuard;

beforeEach(() => {
  users = fakeUsersRepository();
  jwt = new JwtService({ secret: SECRET });
  users.findById.mockResolvedValue(USER_ROW);

  guard = new AdminAuthGuard(users as unknown as UsersRepository, jwt);
});

async function signSession(
  tokenVersion: number = USER_ROW.tokenVersion,
  options: { secret?: string; expiresIn?: number } = {},
): Promise<string> {
  const signer = options.secret == null ? jwt : new JwtService({ secret: options.secret });

  return signer.signAsync(
    { sub: USER_ID, [TOKEN_VERSION_CLAIM]: tokenVersion },
    { expiresIn: options.expiresIn ?? TTL_SECONDS },
  );
}

/**
 * The sign-in route, spelled out here rather than read out of the constant under test.
 *
 * Reading it back would make these tests agree with whatever the constant happens to say — they
 * would follow a typo rather than catch one. Written down, the assertion below pins both the
 * path and the count, and the two tests after it exercise the route that actually exists.
 */
const SIGN_IN_ROUTE = { method: 'POST', path: '/api/admin/auth/login' };

describe('UNAUTHENTICATED_ADMIN_ROUTES', () => {
  it('exempts exactly one route, so widening the hole is a decision rather than a line', () => {
    expect(UNAUTHENTICATED_ADMIN_ROUTES).toEqual([SIGN_IN_ROUTE]);
  });
});

describe('the public surface', () => {
  it('lets a catalog path through with no session', async () => {
    await expect(guard.canActivate(contextFor('GET', '/api/public/products'))).resolves.toBe(true);
  });

  it('lets the health route through with no session', async () => {
    await expect(guard.canActivate(contextFor('GET', '/api/public/health'))).resolves.toBe(true);
  });

  it('reads no account when there is nothing to authorize', async () => {
    await guard.canActivate(contextFor('GET', '/api/public/products'));

    expect(users.findById).not.toHaveBeenCalled();
  });

  it('does not treat a path that merely begins with the prefix as admin', async () => {
    // `/api/administer` is not on the guarded surface. A bare `startsWith` would refuse it with a
    // `401` that claims it is.
    await expect(guard.canActivate(contextFor('GET', '/api/administer'))).resolves.toBe(true);
  });
});

describe('the admin surface', () => {
  it('refuses a request with no cookie at all', async () => {
    await expect(
      guard.canActivate(contextFor('GET', '/api/admin/products')),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuses a request carrying some other cookie', async () => {
    const context = contextFor('GET', '/api/admin/products', 'theme=dark');

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuses an empty session cookie', async () => {
    const context = contextFor('GET', '/api/admin/products', `${SESSION_COOKIE_NAME}=`);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('does not read the account before a token has been accepted', async () => {
    await guard.canActivate(contextFor('GET', '/api/admin/products')).catch(() => undefined);

    expect(users.findById).not.toHaveBeenCalled();
  });

  it('guards the bare admin prefix', async () => {
    await expect(guard.canActivate(contextFor('GET', '/api/admin'))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('guards the admin prefix written with a trailing slash', async () => {
    // One character different, and the kind of path a probing tool sends.
    await expect(guard.canActivate(contextFor('GET', '/api/admin/'))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('refuses a token signed with a key this server did not use', async () => {
    const forged = await signSession(USER_ROW.tokenVersion, { secret: OTHER_SECRET });

    const context = contextFor('GET', '/api/admin/products', cookieHeader(forged));

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuses a token that is not a token at all', async () => {
    const context = contextFor('GET', '/api/admin/products', cookieHeader('not.a.jwt'));

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuses an expired token', async () => {
    const expired = await signSession(USER_ROW.tokenVersion, { expiresIn: -60 });

    const context = contextFor('GET', '/api/admin/products', cookieHeader(expired));

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('accepts a session whose version still matches the account', async () => {
    const token = await signSession();

    const context = contextFor('GET', '/api/admin/products', cookieHeader(token));

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('refuses a session issued before the account token version changed', async () => {
    const token = await signSession(USER_ROW.tokenVersion);
    users.findById.mockResolvedValue({ ...USER_ROW, tokenVersion: USER_ROW.tokenVersion + 1 });

    const context = contextFor('GET', '/api/admin/products', cookieHeader(token));

    // This is what makes a password change end every session that came before it.
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuses a session belonging to an account that no longer exists', async () => {
    const token = await signSession();
    users.findById.mockResolvedValue(null);

    const context = contextFor('GET', '/api/admin/products', cookieHeader(token));

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('looks up the account the token names, not the one that was asked for', async () => {
    const token = await signSession();

    await guard.canActivate(contextFor('GET', '/api/admin/products', cookieHeader(token)));

    expect(users.findById).toHaveBeenCalledWith(USER_ID);
  });

  it('refuses a token whose payload is not a session this code wrote', async () => {
    // Signed with the right key, but missing the claims a session carries. Signature-valid is
    // not the same as well-formed.
    const token = await jwt.signAsync({ sub: USER_ID }, { expiresIn: TTL_SECONDS });

    const context = contextFor('GET', '/api/admin/products', cookieHeader(token));

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuses a token carrying a version that is not a whole number', async () => {
    const token = await jwt.signAsync(
      { sub: USER_ID, [TOKEN_VERSION_CLAIM]: '3' },
      { expiresIn: TTL_SECONDS },
    );

    const context = contextFor('GET', '/api/admin/products', cookieHeader(token));

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe('the one exempt route', () => {
  it('lets sign-in through with no session', async () => {
    const context = contextFor(SIGN_IN_ROUTE.method, SIGN_IN_ROUTE.path);

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('refuses the sign-in path under a method that is not the exempt one', async () => {
    // The exemption is a method and a path, not a path. `GET /api/admin/auth/login` is not a way
    // to obtain a session and has no business being reachable.
    const context = contextFor('GET', SIGN_IN_ROUTE.path);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('does not exempt a path that merely resembles sign-in', async () => {
    const context = contextFor(SIGN_IN_ROUTE.method, `${SIGN_IN_ROUTE.path}/extra`);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
