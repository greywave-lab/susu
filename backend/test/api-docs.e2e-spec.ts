import type { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createApiDocument, setupApiDocs } from '../src/docs/api-docs.js';
import { createTestApp, type TestApp } from './support/test-app.js';

// The OpenAPI document (served at /docs/json) covers every route, with its
// parameters, response shapes and the cookie session where one is needed.
describe('API docs (e2e)', () => {
  let testApp: TestApp;
  let app: INestApplication<App>;
  let doc: OpenAPIObject;

  beforeEach(async () => {
    testApp = await createTestApp();
    ({ app } = testApp);
    doc = createApiDocument(app);
  });

  afterEach(async () => {
    await testApp.close();
  });

  it('documents every route', () => {
    expect(Object.keys(doc.paths).sort()).toEqual([
      '/health',
      '/v1/auth/challenge',
      '/v1/auth/logout',
      '/v1/auth/me',
      '/v1/auth/verify',
      '/v1/groups',
      '/v1/groups/{address}',
      '/v1/groups/{address}/activity',
      '/v1/groups/{address}/invites',
      '/v1/me',
      '/v1/members/{address}',
    ]);
  });

  it('describes query parameters from the validation schemas', () => {
    const names = (doc.paths['/v1/groups'].get?.parameters ?? []).map((p) => 'name' in p && p.name);
    expect(names).toEqual(expect.arrayContaining(['limit', 'offset']));
  });

  it('describes response bodies as named schemas', () => {
    expect(Object.keys(doc.components?.schemas ?? {})).toEqual(
      expect.arrayContaining(['Circle', 'GroupDetail', 'WalletOverview', 'AuthChallenge']),
    );
    expect(JSON.stringify(doc.paths['/v1/groups/{address}'].get?.responses['200'])).toContain(
      'GroupDetail',
    );
  });

  it('marks signed-in routes with the session cookie', () => {
    expect(doc.components?.securitySchemes?.session).toMatchObject({
      type: 'apiKey',
      in: 'cookie',
      name: 'susu_session',
    });
    expect(doc.paths['/v1/me'].get?.security).toEqual([{ session: [] }]);
    expect(doc.paths['/v1/groups'].get?.security).toBeUndefined();
  });

  it('serves the UI at /docs and the JSON at /docs/json', async () => {
    const docsApp = await createTestApp({}, setupApiDocs);
    const server = docsApp.app.getHttpServer();
    try {
      const json = await request(server).get('/docs/json').expect(200);
      expect(json.body.info.title).toBe('Susu API');
      const ui = await request(server).get('/docs').expect(200);
      expect(ui.text).toContain('swagger-ui');
    } finally {
      await docsApp.close();
    }
  });
});
