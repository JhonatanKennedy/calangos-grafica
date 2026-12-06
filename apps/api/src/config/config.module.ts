import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AUTH_CONFIG, authConfigProvider } from './auth.config';

/**
 * `.env` lives at the repository root, but a workspace script runs with the workspace as its
 * working directory. Both candidates are listed so `npm run dev -w apps/api` and a run from
 * the repository root resolve the same file.
 */
const ENV_FILE_CANDIDATES = ['.env', '../../.env'];

/**
 * Global, so no feature module has to re-import it and `DATABASE_URL` is reachable through
 * `ConfigService` rather than `process.env`.
 *
 * `@Global()` here rather than only on `ConfigModule`: `ConfigService` being globally injectable
 * is not the same as *this module's* parsed values being so, and a module that injected
 * `AUTH_CONFIG` without importing this one would fail at bootstrap with a message about a
 * missing provider rather than about a missing setting. `PrismaModule` is global on the same
 * grounds — one instance for the process, and wiring that a feature module restates says
 * nothing.
 *
 * Registering `authConfigProvider` here is also what makes a bad auth configuration a *startup*
 * failure: Nest instantiates the providers of every loaded module at bootstrap, so the read
 * happens once, before the first request, and a deployment missing `JWT_SECRET` never reaches
 * the point of serving traffic.
 */
@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ENV_FILE_CANDIDATES,
    }),
  ],
  providers: [authConfigProvider],
  exports: [AUTH_CONFIG],
})
export class AppConfigModule {}
