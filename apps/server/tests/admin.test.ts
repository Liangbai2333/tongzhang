import { afterEach, describe, expect, it } from 'vitest';
import { errorResponseSchema } from '@tongzhang/contracts';
import { buildApp } from '../src/app.js';
import { adminUserIdsConfig, readEnv } from '../src/config/env.js';

const baseEnv = {
  NODE_ENV: 'test',
  PGHOST: '127.0.0.1',
  PGPORT: '1',
  AUTH_JWT_SECRET: 'ab'.repeat(32),
  PGUSER: 'test',
  PGPASSWORD: 'test',
  PGDATABASE: 'test',
  LOG_LEVEL: 'silent',
};

const apps: Awaited<ReturnType<typeof buildApp>>[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe('admin config & HTTP route guards', () => {
  it('parses ADMIN_USER_IDS into a lowercase set, defaults to empty and rejects non-UUIDs', () => {
    const id = '7F3A0C1E-2B4D-4E6F-8A9B-0C1D2E3F4A5B';
    expect([...adminUserIdsConfig(readEnv(baseEnv))]).toEqual([]);
    expect([
      ...adminUserIdsConfig(
        readEnv({ ...baseEnv, ADMIN_USER_IDS: ` ${id}, ${id.toLowerCase()} ` }),
      ),
    ]).toEqual([id.toLowerCase()]);
    // Emails are refused: sign-up does not prove email ownership.
    expect(() => readEnv({ ...baseEnv, ADMIN_USER_IDS: 'admin@example.com' })).toThrow();
  });

  it('publishes /api/v1/admin/* OpenAPI paths and rejects anonymous access with 401', async () => {
    const app = await buildApp(readEnv(baseEnv));
    apps.push(app);
    const spec = (await app.inject('/docs/json')).json();
    for (const path of [
      '/api/v1/admin/me',
      '/api/v1/admin/overview',
      '/api/v1/admin/users',
      '/api/v1/admin/ledgers',
      '/api/v1/admin/expenses',
      '/api/v1/admin/settlements',
      '/api/v1/admin/audit-logs',
      '/api/v1/admin/images',
      '/api/v1/admin/images/cleanup',
    ]) {
      expect(spec.paths).toHaveProperty(path);
    }

    for (const url of [
      '/api/v1/admin/me',
      '/api/v1/admin/overview',
      '/api/v1/admin/users',
      '/api/v1/admin/ledgers',
      '/api/v1/admin/expenses',
      '/api/v1/admin/settlements',
      '/api/v1/admin/audit-logs',
      '/api/v1/admin/images',
    ]) {
      const response = await app.inject(url);
      expect(response.statusCode).toBe(401);
      expect(errorResponseSchema.parse(response.json()).error.code).toBe('UNAUTHENTICATED');
    }
  });
});
