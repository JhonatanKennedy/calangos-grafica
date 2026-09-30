import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

/**
 * `.env` lives at the repository root, but a workspace script runs with the workspace as its
 * working directory. Both candidates are listed so `npm run dev -w apps/api` and a run from
 * the repository root resolve the same file.
 */
const ENV_FILE_CANDIDATES = ['.env', '../../.env'];

/**
 * Global, so no feature module has to re-import it and `DATABASE_URL` is reachable through
 * `ConfigService` rather than `process.env`.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ENV_FILE_CANDIDATES,
    }),
  ],
})
export class AppConfigModule {}
