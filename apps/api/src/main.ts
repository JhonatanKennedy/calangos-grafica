import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap';

/** Local development default. Production supplies the port through the platform. */
const DEFAULT_PORT = 3000;

/**
 * `ConfigService` hands back the raw string, so it is parsed rather than cast. A port that is
 * missing or unparseable falls back to the default instead of producing `NaN`.
 */
function resolvePort(config: ConfigService): number {
  const parsed = Number.parseInt(config.get<string>('PORT') ?? '', 10);
  return Number.isNaN(parsed) ? DEFAULT_PORT : parsed;
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureApp(app);

  await app.listen(resolvePort(app.get(ConfigService)));
}

void bootstrap();
