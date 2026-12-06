import { ValidationPipe, type INestApplication } from '@nestjs/common';

/**
 * The unauthenticated and admin surfaces are separated by route prefix, and the auth guard is
 * applied at the prefix level so that a new admin route cannot forget it. The prefix lives
 * here rather than inline in `main.ts` so the integration tests exercise the same bootstrap
 * the server does — a test that set its own prefix would pass while the real app was wrong.
 */
export const GLOBAL_PREFIX = 'api';

/**
 * Validation belongs at the edge: every handler downstream of this pipe can treat its DTO as
 * already checked rather than re-verifying it.
 *
 * `whitelist` strips properties the DTO does not declare, and `forbidNonWhitelisted` turns a
 * stripped property into a `400` rather than a silent omission — a client sending a field the
 * contract does not have should hear about it. `transform` is what makes the DTO an instance
 * rather than a bag of strings, which is what the `class-validator` decorators need to run at
 * all.
 *
 * It is registered here, beside the prefix, and for the same reason: the integration tests call
 * `configureApp` rather than restating it, so they exercise the pipe the server runs.
 *
 * Exported so a DTO's unit tests can validate against the same three settings. A spec that wrote
 * them out again would keep passing if `whitelist` were turned off here, and the DTOs' tests are
 * largely about those settings: `forbidNonWhitelisted` is what refuses a field the contract does
 * not name, and `transform` (without `enableImplicitConversion`) is what keeps `"5"` from being
 * accepted as a quantity.
 */
export const VALIDATION_PIPE_OPTIONS = {
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
} as const;

const VALIDATION_PIPE = new ValidationPipe(VALIDATION_PIPE_OPTIONS);

export function configureApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix(GLOBAL_PREFIX);
  app.useGlobalPipes(VALIDATION_PIPE);

  return app;
}
