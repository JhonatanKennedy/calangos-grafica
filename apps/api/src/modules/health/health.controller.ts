import type { HealthResponse } from '@calangos/shared';
import { Controller, Get } from '@nestjs/common';

/** Identifies this service in the payload. There is no configuration for it yet. */
const SERVICE_NAME = 'calangos-api';

/**
 * The only unauthenticated route in the application.
 *
 * It sits under `/public` because that prefix is the documented unauthenticated surface, and
 * the guard protecting `/api/admin` is applied at the prefix level — a route living outside
 * both prefixes would need special-casing the moment that guard lands.
 *
 * It returns no product data, so no public field whitelist applies yet. There is no service
 * and no repository behind it: no state transition and no query exists, so both would be
 * pass-through files existing only to satisfy a diagram.
 */
@Controller('public/health')
export class HealthController {
  @Get()
  getHealth(): HealthResponse {
    return { status: 'ok', service: SERVICE_NAME };
  }
}
