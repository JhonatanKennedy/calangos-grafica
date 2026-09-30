import { describe, expect, it } from 'vitest';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  // The controller has no injected dependencies, so it is constructed directly. This is
  // what keeps it in the unit tier: no container, no port, no database.
  const controller = new HealthController();

  it('reports an ok status', () => {
    expect(controller.getHealth().status).toBe('ok');
  });

  it('names the service it is reporting for', () => {
    expect(controller.getHealth().service).toBe('calangos-api');
  });

  it('returns exactly the health fields and no product fields', () => {
    expect(Object.keys(controller.getHealth()).sort()).toEqual(['service', 'status']);
  });
});
