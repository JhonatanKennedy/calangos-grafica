import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { AUTH_CONFIG, type AuthConfig } from '../../config/auth.config';
import { AdminFallbackController } from './admin-fallback.controller';
import { AdminAuthGuard } from './auth.guard';
import {
  AuthController,
  LOGIN_THROTTLE_LIMIT,
  LOGIN_THROTTLE_TTL_MILLISECONDS,
} from './auth.controller';
import { AuthService } from './auth.service';
import { UsersRepository } from './users.repository';

/**
 * The admin's session: who may reach `/api/admin`, and what proves that they may.
 *
 * `CLAUDE.md` calls the public/admin boundary the most important rule in the repository, and this
 * module is where it is enforced. It owns three things — the account lookup, the credential check
 * and the guard that reads the session cookie — which is why they live together rather than
 * split across an `auth` module and a `users` one: the guard needs both halves, and nothing
 * outside this module has any business loading a `User` row.
 *
 * **The guard is global.** `APP_GUARD` is a Nest provider that applies to every route in the
 * application, and it is registered *here* rather than in `main.ts` or on each controller for the
 * reason `CLAUDE.md` gives: the protection has to be a property of the `/api/admin` prefix, so
 * that a controller written next year is protected without its author knowing this file exists.
 * The class itself returns `true` for anything outside that prefix, so the public surface behaves
 * exactly as it did before this module existed.
 *
 * `JwtModule` is registered here rather than with `JwtModule.register`, so the signing key comes
 * from `AUTH_CONFIG` — already read and validated at bootstrap — instead of a `process.env` read
 * at module-load time. That is the same rule as everything else in the config layer: the key is
 * checked once, when the process starts, rather than the first time somebody signs in.
 *
 * Not importing `PrismaModule`: it is `@Global()`, so the repository reaches `PrismaService`
 * without restating that it needs a database. `AppConfigModule` is global too, so `AUTH_CONFIG`
 * arrives without an import — and nothing here touches `ConfigService`, which is what keeps the
 * "configuration is read in one place" rule true.
 *
 * `UsersRepository` is deliberately **not** exported. The guard and the service that need it are
 * both in this module; an export would be an invitation for some other module to start reading
 * accounts, which is the boundary this file exists to hold.
 *
 * `ThrottlerModule` is imported for the *login route alone*. The module is what supplies
 * `ThrottlerGuard` with its options, so it has to be importable where the guard is applied — and
 * the guard is applied with `@UseGuards` on one handler rather than registered as an `APP_GUARD`
 * like `AdminAuthGuard` above. The two guards sitting in the same module with opposite scopes is
 * the deliberate part: the session check must cover a prefix nobody remembers to decorate, and
 * the rate limit must not cover a public catalogue that nobody asked to have limited.
 */
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [AUTH_CONFIG],
      useFactory: (config: AuthConfig) => ({ secret: config.jwtSecret }),
    }),
    // One named throttler — the implicit `default` — whose values are the constants the login
    // handler applies. Registered here rather than in `AppModule` so that deleting this module
    // would take the limit with it instead of leaving a policy with no route to govern.
    ThrottlerModule.forRoot([
      { limit: LOGIN_THROTTLE_LIMIT, ttl: LOGIN_THROTTLE_TTL_MILLISECONDS },
    ]),
  ],
  // Order matters here, and it is the one place in this module where it does.
  // `AdminFallbackController` is a wildcard over the whole `/api/admin` prefix — it exists so that
  // the guard runs on paths that match no route — so anything declared after it would be hidden
  // behind it. `AuthController` first, wildcard last.
  controllers: [AuthController, AdminFallbackController],
  providers: [
    UsersRepository,
    AuthService,
    AdminAuthGuard,
    { provide: APP_GUARD, useClass: AdminAuthGuard },
  ],
})
export class AuthModule {}
