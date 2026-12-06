import type { AdminSession } from '../../contracts';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { User } from '@prisma/client';
import { AUTH_CONFIG, type AuthConfig } from '../../config/auth.config';
import { toAdminSession } from './admin-session.mapper';
import { AuthService } from './auth.service';
import { SESSION_COOKIE_NAME, sessionCookieOptions } from './cookie';
import { CurrentAccount } from './current-account.decorator';
import { LoginDto } from './dto/login.dto';
import type { CookieWriter } from './http';

/**
 * How many sign-in attempts one caller gets, and over how long.
 *
 * Five in a minute, which is generous for a shop with one administrator who signs in, and small
 * enough that guessing a password is bounded rather than merely slow. The window is what makes it
 * usable: a limit with no window is a permanent lockout after the fifth typo, and this account is
 * the only way into the console.
 *
 * Exported because `auth.module.ts` registers the same pair with `ThrottlerModule`, and because
 * the integration suite has to know how many requests "beyond the limit" is. Both would otherwise
 * write the number a second time, and a limit that disagreed with the decorator applying it would
 * be a policy nobody could read off either file.
 */
export const LOGIN_THROTTLE_LIMIT = 5;

/** The window, in milliseconds — the unit `@nestjs/throttler` v5 and later take. */
export const LOGIN_THROTTLE_TTL_MILLISECONDS = 60_000;

/**
 * The session's two routes: the one that establishes it, and the one that reports it.
 *
 * `admin/auth` under the `api` global prefix puts these at `/api/admin/auth/login` and
 * `/api/admin/auth/me`, and the login route is the single entry in
 * `UNAUTHENTICATED_ADMIN_ROUTES`. That the two agree is not left to reading: the guard's unit
 * test pins the constant, and the integration tests call both paths for real.
 *
 * This is the only place in the application that writes a session cookie, and it writes nothing
 * else — no token in a body, no `localStorage` guidance, no second delivery mechanism to keep in
 * step with the first.
 */
@Controller('admin/auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  /**
   * `200` rather than the `201` `@Post` defaults to.
   *
   * Signing in creates no resource the client can point at; the session exists in a cookie, and
   * the `admin-auth` spec pins the status at `200` for exactly that reason. A `201` with no
   * `Location` would be describing a thing that was not made.
   *
   * `@Res({ passthrough: true })` is what lets the handler both write a header and return a body.
   * A plain `@Res()` would hand Nest the whole response and silently stop it from serialising the
   * return value, which is a failure that looks like an empty response rather than an error.
   *
   * The token goes into the cookie and nowhere else. The body carries the account instead:
   * something has to be there for the console to read the outcome from, and the `AdminSession`
   * that `me` returns is the honest thing to put there — one shape, describable in one place.
   * The username it reports is the one that was submitted, which is the row that was found:
   * the lookup is a `findUnique` on the unique `username` column, so a success means the stored
   * username and the submitted one are the same string.
   *
   * **The throttle is on this handler and not on the application.** `@UseGuards(ThrottlerGuard)`
   * here applies to this route alone, which is the whole point (design D10): a global
   * `APP_GUARD` would rate-limit `/api/public/products` as well, and that is a behaviour change
   * to the unauthenticated catalogue — a surface this change has no business touching, and one a
   * crawler could trip. Guessing a password and reading a shop's catalogue are not the same
   * request and do not deserve the same policy.
   *
   * Note what the limit does *not* discriminate on: every attempt counts, whether the credentials
   * were right or wrong. A counter that only counted failures would be a counter an attacker
   * could reset by signing in correctly once, which is exactly what they cannot do.
   */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({
    default: { limit: LOGIN_THROTTLE_LIMIT, ttl: LOGIN_THROTTLE_TTL_MILLISECONDS },
  })
  async signIn(
    @Body() credentials: LoginDto,
    @Res({ passthrough: true }) response: CookieWriter,
  ): Promise<AdminSession> {
    const token = await this.auth.signIn(credentials.username, credentials.password);

    response.cookie(
      SESSION_COOKIE_NAME,
      token,
      sessionCookieOptions(this.config.sessionTtlSeconds),
    );

    return { username: credentials.username };
  }

  /**
   * Whether a session exists, and whose it is.
   *
   * The route exists because the cookie is `HttpOnly`: no script can read it, so the console has
   * no other way to ask "am I signed in?" — it cannot look, only ask. That is also why this is a
   * `200`/`401` rather than a boolean in a body: the answer that matters is the status, and the
   * console's data layer is built to read it there.
   *
   * It requires no code of its own to be protected. It sits under `/api/admin`, so the guard
   * refuses it before this method runs, and the decorator's parameter can only be reached by a
   * request that already passed.
   */
  @Get('me')
  getSession(@CurrentAccount() account: User): AdminSession {
    return toAdminSession(account);
  }
}
