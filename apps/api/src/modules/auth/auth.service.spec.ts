import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { User } from '@prisma/client';
import { hash, verify } from 'argon2';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthConfig } from '../../config/auth.config';
import { AuthService } from './auth.service';
import { TOKEN_VERSION_CLAIM } from './session-token';
import { UsersRepository } from './users.repository';

/**
 * `verify` is wrapped rather than replaced.
 *
 * The behaviour worth pinning here is not only what sign-in *answers* but how much work it does
 * on the way: an unknown username must still cost a password verification, or the route becomes a
 * stopwatch for finding out which usernames exist. That cannot be observed from the return value,
 * so the real function is kept and counted. Argon2 is a crypto boundary, which is the one kind of
 * collaborator a unit test here is allowed to stand in front of.
 */
vi.mock('argon2', async (importOriginal) => {
  const actual = await importOriginal<typeof import('argon2')>();

  return { ...actual, verify: vi.fn(actual.verify) };
});

const USERNAME = 'admin';
const PASSWORD = 'a-password-nobody-guesses';
const SECRET = 'unit-tier-signing-key';
const TTL_SECONDS = 60 * 60;
const TOKEN_VERSION = 3;
const USER_ID = '8f1c2d3e-4a5b-4c6d-9e7f-8a9b0c1d2e3f';

/**
 * Hashed with deliberately cheap parameters. The stored hash's strength is a property of
 * `prisma/seed.mjs`, not of this class, and paying argon2's real cost in every case here would
 * buy nothing the seed's own verification does not already cover.
 */
const STORED_PASSWORD_HASH = await hash(PASSWORD, { memoryCost: 1024, timeCost: 1 });

const USER_ROW: User = {
  id: USER_ID,
  username: USERNAME,
  passwordHash: STORED_PASSWORD_HASH,
  tokenVersion: TOKEN_VERSION,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
};

interface FakeUsersRepository {
  findByUsername: ReturnType<typeof vi.fn>;
  findById: ReturnType<typeof vi.fn>;
}

/**
 * A hand-written fake, and cast: `UsersRepository` keeps its `PrismaService` in a private field,
 * and a private member makes a class type nominal, so no object literal satisfies it however
 * exactly it matches. The cost is that this fake would not notice a changed repository
 * signature; the integration tier is what covers that.
 */
function fakeUsersRepository(): FakeUsersRepository {
  return { findByUsername: vi.fn(), findById: vi.fn() };
}

let users: FakeUsersRepository;
let jwt: JwtService;
let service: AuthService;

beforeEach(() => {
  users = fakeUsersRepository();
  jwt = new JwtService({ secret: SECRET });

  const config: AuthConfig = { jwtSecret: SECRET, sessionTtlSeconds: TTL_SECONDS };

  service = new AuthService(users as unknown as UsersRepository, jwt, config);
  vi.mocked(verify).mockClear();
});

describe('signIn', () => {
  it('returns a token signed with the configured secret for the correct credentials', async () => {
    users.findByUsername.mockResolvedValue(USER_ROW);

    const token = await service.signIn(USERNAME, PASSWORD);

    await expect(jwt.verifyAsync(token)).resolves.toBeDefined();
  });

  it('names the account as the token subject', async () => {
    users.findByUsername.mockResolvedValue(USER_ROW);

    const token = await service.signIn(USERNAME, PASSWORD);

    expect(jwt.decode<Record<string, unknown>>(token).sub).toBe(USER_ID);
  });

  it('carries the account token version, so a later change can invalidate it', async () => {
    users.findByUsername.mockResolvedValue(USER_ROW);

    const token = await service.signIn(USERNAME, PASSWORD);

    expect(jwt.decode<Record<string, unknown>>(token)[TOKEN_VERSION_CLAIM]).toBe(TOKEN_VERSION);
  });

  it('expires the token after the configured lifetime', async () => {
    users.findByUsername.mockResolvedValue(USER_ROW);

    const token = await service.signIn(USERNAME, PASSWORD);
    const payload = jwt.decode<Record<string, number>>(token);

    expect(payload.exp - payload.iat).toBe(TTL_SECONDS);
  });

  it('puts nothing in the token that is worth reading if it leaks', async () => {
    users.findByUsername.mockResolvedValue(USER_ROW);

    const token = await service.signIn(USERNAME, PASSWORD);
    const payload = JSON.stringify(jwt.decode<Record<string, unknown>>(token));

    expect(payload).not.toContain(PASSWORD);
    expect(payload).not.toContain(USERNAME);
  });

  it('looks the account up by the username it was given', async () => {
    users.findByUsername.mockResolvedValue(USER_ROW);

    await service.signIn(USERNAME, PASSWORD);

    expect(users.findByUsername).toHaveBeenCalledWith(USERNAME);
  });

  it('refuses a wrong password with 401', async () => {
    users.findByUsername.mockResolvedValue(USER_ROW);

    await expect(service.signIn(USERNAME, 'not-the-password')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('refuses an unknown username with 401', async () => {
    users.findByUsername.mockResolvedValue(null);

    await expect(service.signIn('nobody', PASSWORD)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('answers a wrong password and an unknown username identically', async () => {
    users.findByUsername.mockResolvedValueOnce(USER_ROW).mockResolvedValueOnce(null);

    const wrongPassword = await service.signIn(USERNAME, 'not-the-password').catch(toResponse);
    const unknownUser = await service.signIn('nobody', PASSWORD).catch(toResponse);

    // The spec requires the same status *and* the same body, so that nothing in the response
    // says which half of the pair was wrong.
    expect(wrongPassword).toEqual(unknownUser);
    expect(wrongPassword.status).toBe(401);
  });

  it('verifies a password even when the username is unknown, so neither refusal is quicker', async () => {
    users.findByUsername.mockResolvedValue(null);

    await service.signIn('nobody', PASSWORD).catch(() => undefined);

    // Without this the route answers far faster for a username that does not exist, which is a
    // usable signal on an endpoint an attacker may call until the rate limit stops them.
    expect(vi.mocked(verify)).toHaveBeenCalledOnce();
  });

  it('returns no token when the credentials are refused', async () => {
    users.findByUsername.mockResolvedValue(USER_ROW);

    const token = await service.signIn(USERNAME, 'not-the-password').catch(() => null);

    expect(token).toBeNull();
  });
});

/** The status and body of a thrown Nest exception, for comparing two refusals. */
function toResponse(error: unknown): { status: number; body: unknown } {
  const exception = error as UnauthorizedException;

  return { status: exception.getStatus(), body: exception.getResponse() };
}
