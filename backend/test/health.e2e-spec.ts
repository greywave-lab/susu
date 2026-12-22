import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import type { inMemoryRepositories } from './support/in-memory.repositories.js';
import { createTestApp, type TestApp } from './support/test-app.js';

// GET /health, which Render polls before and while a release takes traffic.
describe('GET /health (e2e)', () => {
  let testApp: TestApp;
  let app: INestApplication<App>;
  let repos: ReturnType<typeof inMemoryRepositories>;

  beforeEach(async () => {
    testApp = await createTestApp();
    ({ app, repos } = testApp);
  });

  afterEach(async () => {
    await testApp.close();
  });

  it('returns 200 with the database up', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);

    expect(res.body).toMatchObject({ status: 'ok', info: { database: { status: 'up' } } });
    expect(res.headers['cache-control']).toContain('no-store');
  });

  it('returns 503 when the database is down', async () => {
    repos.database.up = false;

    const res = await request(app.getHttpServer()).get('/health').expect(503);

    expect(res.body).toMatchObject({ status: 'error', error: { database: { status: 'down' } } });
  });

  it('is not rate-limited', async () => {
    // Well past the default limit, as a frequent health checker would go.
    for (let i = 0; i < 150; i++) {
      await request(app.getHttpServer()).get('/health').expect(200);
    }
  });
});
