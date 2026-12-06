import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { verify } from 'argon2';
import { AUTH_CONFIG, type AuthConfig } from '../../config/auth.config';
import { TOKEN_VERSION_CLAIM } from './session-token';
import { UsersRepository } from './users.repository';

/**
 * What a refused sign-in says. One message, used by every refusal path.
 *
 * The `admin-auth` spec requires that an unknown username and a wrong password produce the same
 * status *and the same body*, so this cannot be varied by the reason. The constant is where a
 * reader finds out that it is load-bearing — the same shape as `NOT_FOUND_MESSAGE` in
 * `products.service.ts`, and for the same reason: this is exactly the kind of string that gets
 * "improved" into "user not found" without a test noticing.
 */
const INVALID_CREDENTIALS_MESSAGE = 'Invalid credentials';

/**
 * A real argon2 hash of a value nothing uses, verified against when the username does not exist.
 *
 * Without it the two refusal paths differ in *how long they take*: a wrong password costs an
 * argon2 verification, and an unknown username would return immediately. The status and the body
 * would match and a stopwatch would still tell the two apart — which is information about which
 * usernames exist, on a route an attacker may call as often as the rate limit allows.
 *
 * Verifying against this instead spends the same work and always fails. It is a constant rather
 * than a hash computed at boot because computing one would cost an argon2 hash on every start,
 * and because the value it hashes is irrelevant: nothing needs to match it.
 */
const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,p=4,t=3$Cmv4o7UIaNd7dXrgXoKzNg$UsTFrGMQwZ9vXnAHESZXhQhPUDzaV5nZA5OCUAqvilo';

/**
 * Signing in: turning a username and a password into a session, or refusing.
 *
 * It holds no session state and has no idea a cookie exists — it returns the token and the
 * controller decides how to deliver it. That split is what lets the guard and the controller
 * share one definition of what a session is without either of them doing the other's job.
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly jwt: JwtService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  /**
   * The session token for these credentials.
   *
   * Throws `UnauthorizedException` for every way of being wrong, so there is no return value
   * that means "no" — a caller cannot forget to check one.
   */
  async signIn(username: string, password: string): Promise<string> {
    const user = await this.users.findByUsername(username);

    // Always verified, even when there is no user. The hash is the stored one when there is,
    // and `DUMMY_PASSWORD_HASH` when there is not, so both paths cost the same.
    const passwordMatches = await verify(user?.passwordHash ?? DUMMY_PASSWORD_HASH, password);

    // `user == null` first: an unknown username must be refused even in the impossible case
    // that the supplied password matched the dummy hash.
    if (user == null || !passwordMatches) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    return this.issueToken(user.id, user.tokenVersion);
  }

  /**
   * Signs a token carrying the account and the version it was issued against.
   *
   * `expiresIn` is seconds, from `AUTH_CONFIG` — parsed once at bootstrap rather than here, so
   * this method cannot be the thing that mistakes `"8h"` for eight seconds.
   */
  private issueToken(userId: string, tokenVersion: number): Promise<string> {
    return this.jwt.signAsync(
      { sub: userId, [TOKEN_VERSION_CLAIM]: tokenVersion },
      { expiresIn: this.config.sessionTtlSeconds },
    );
  }
}
