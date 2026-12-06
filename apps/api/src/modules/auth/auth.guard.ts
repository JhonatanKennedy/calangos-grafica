import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { SESSION_COOKIE_NAME, readCookie } from './cookie';
import { ADMIN_ROUTE_PREFIX, type GuardedRequest } from './http';
import { toSessionClaims, type SessionClaims } from './session-token';
import { UsersRepository } from './users.repository';

/**
 * What a refused request is told. One message for every way of being refused.
 *
 * Exported because `CurrentAccount` refuses with it too, when it is reached without the guard
 * having run. Two strings would be two answers to the same question, and the console keys off
 * the status rather than the text — which is exactly why the text drifting would go unnoticed.
 */
export const UNAUTHORIZED_MESSAGE = 'Authentication required';

/** A route under the admin prefix that deliberately does not require a session. */
export interface UnauthenticatedAdminRoute {
  readonly method: string;
  readonly path: string;
}

/**
 * The **only** route under `/api/admin` that may be called without a session.
 *
 * This is a list rather than a decorator on the handler, and that is the load-bearing decision in
 * this file. The Nest idiom is a `@Public()` decorator that opt-outs of a guard, and it was
 * rejected because it inverts the default: with a decorator, "which routes are exempt?" is a
 * search across every controller, and each new use silently widens the hole. `CLAUDE.md` requires
 * the protection to be a property of the prefix rather than of each route, and an exemption
 * written here is read by the guard, is the same list a test can assert the length of, and cannot
 * be added by a controller author who never opened this file.
 *
 * There is exactly one entry. `auth.guard.spec.ts` fails if a second appears, which is the point:
 * adding one should be a decision somebody has to argue for, not a line somebody adds.
 */
export const UNAUTHENTICATED_ADMIN_ROUTES: readonly UnauthenticatedAdminRoute[] = [
  { method: 'POST', path: '/api/admin/auth/login' },
];

/**
 * The session check for the whole admin surface, registered as a global `APP_GUARD`.
 *
 * Global rather than `@UseGuards` on a controller, for the reason `CLAUDE.md` gives: a controller
 * added next year must be protected without its author doing anything. A guard that has to be
 * remembered is a guard that will one day not be.
 *
 * It runs for *every* request in the application, so its first act is to return `true` for
 * anything that is not under `/api/admin`. That keeps the public surface's behaviour identical —
 * the catalog sets no cookie, reads none, and would not notice this class existed — and the
 * existing public integration tests are what hold it to that.
 *
 * Refusal is a thrown `UnauthorizedException`, not a returned `false`. Nest evaluates guards
 * before the route handler, so a refused request never reaches a service: a `POST` that is going
 * to be refused cannot write a row and then report a failure.
 */
@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(
    private readonly users: UsersRepository,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<GuardedRequest>();
    const path = normalizePath(request.path);

    if (!isAdminPath(path)) {
      return true;
    }

    if (isExempt(request.method, path)) {
      return true;
    }

    await this.assertSession(request);

    return true;
  }

  /**
   * Refuses unless the request carries a session this server issued and still honours.
   *
   * Four ways to fail, all of them the same answer: no cookie, a token that does not verify, a
   * token whose payload is not a session this code wrote, and a token whose account is gone. A
   * caller cannot tell them apart, which is deliberate — the only party who benefits from the
   * distinction is the one guessing.
   */
  private async assertSession(request: GuardedRequest): Promise<void> {
    const token = readCookie(request.headers.cookie, SESSION_COOKIE_NAME);

    if (token == null || token === '') {
      throw this.unauthorized();
    }

    const claims = await this.readClaims(token);

    if (claims == null) {
      throw this.unauthorized();
    }

    const user = await this.users.findById(claims.userId);

    // The `tokenVersion` comparison is what makes a password change end every session issued
    // before it. Rejecting a *missing* account matters for the same reason as a mismatched
    // version: a token for a deleted user is a token for nobody.
    if (user == null || user.tokenVersion !== claims.tokenVersion) {
      throw this.unauthorized();
    }

    // Handed to the handler so a route that needs to know who is asking does not verify the same
    // token a second time. The row is already loaded, and `readonly` above is about the request
    // line, not about this.
    request.account = user;
  }

  /**
   * The claims a token carries, or `null` if it carries none this server would accept.
   *
   * `verifyAsync` covers the signature and the expiry — an expired token throws, so expiry needs
   * no check here. Everything it throws is caught into `null` rather than allowed to escape,
   * because an exception from a JWT library is not something to surface: a caller holding a
   * forged token should learn that it did not work and nothing about why.
   */
  private async readClaims(token: string): Promise<SessionClaims | null> {
    try {
      const payload = await this.jwt.verifyAsync<Record<string, unknown>>(token);

      return toSessionClaims(payload);
    } catch {
      return null;
    }
  }

  private unauthorized(): UnauthorizedException {
    return new UnauthorizedException(UNAUTHORIZED_MESSAGE);
  }
}

/**
 * Drops a trailing slash, so `/api/admin/` is recognised as the same path as `/api/admin`.
 *
 * Without this, the prefix check would miss a request that is one character different from one it
 * catches — and the request it would miss is exactly the kind that gets sent by a tool probing
 * the surface.
 */
function normalizePath(path: string): string {
  return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
}

/**
 * Whether a path is on the guarded surface.
 *
 * The prefix test is `===` or `startsWith(prefix + '/')` rather than a bare `startsWith`: a bare
 * one would also match `/api/administer`, which is not on this surface and has no business being
 * refused with a `401` that says it is.
 */
function isAdminPath(path: string): boolean {
  return path === ADMIN_ROUTE_PREFIX || path.startsWith(`${ADMIN_ROUTE_PREFIX}/`);
}

/** Whether this exact method and path is one of the deliberate exemptions. */
function isExempt(method: string, path: string): boolean {
  const upperMethod = method.toUpperCase();

  return UNAUTHENTICATED_ADMIN_ROUTES.some(
    (route) => route.method === upperMethod && route.path === path,
  );
}
