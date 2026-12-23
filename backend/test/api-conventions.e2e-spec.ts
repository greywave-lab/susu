import { Keypair } from '@stellar/stellar-sdk';
import request from 'supertest';
import { aCircle } from './support/builders.js';
import { createTestApp, type TestApp } from './support/test-app.js';

// The rules every API route follows: /v1 versioning, one error body with
// field-level validation errors, a small body limit, and rate limits with
// Retry-After.
describe('API conventions (e2e)', () => {
  let testApp: TestApp | undefined;

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
  });

  async function app(env: Record<string, string> = {}) {
    testApp = await createTestApp({}, undefined, env);
    return testApp.app.getHttpServer();
  }

  describe('versioning', () => {
    it('serves the API under /v1', async () => {
      await request(await app())
        .get('/v1/groups')
        .expect(200);
    });

    it('does not serve unversioned API routes', async () => {
      const res = await request(await app())
        .get('/groups')
        .expect(404);
      expect(res.body).toMatchObject({ statusCode: 404, error: 'Not Found' });
    });

    it('keeps the health check unversioned', async () => {
      const server = await app();
      await request(server).get('/health').expect(200);
      await request(server).get('/v1/health').expect(404);
    });
  });

  describe('validation errors', () => {
    it('names the invalid route param', async () => {
      const res = await request(await app())
        .get('/v1/members/xyz')
        .expect(400);
      expect(res.body).toEqual({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Invalid param',
        errors: [{ path: 'address', message: 'must be a Stellar account address (G...)' }],
      });
    });

    it('names each invalid query value', async () => {
      const res = await request(await app())
        .get('/v1/groups?limit=0&offset=-1')
        .expect(400);
      expect(res.body.message).toBe('Invalid query');
      expect(res.body.errors.map((e: { path: string }) => e.path).sort()).toEqual([
        'limit',
        'offset',
      ]);
    });

    it('names invalid and unknown body fields', async () => {
      const server = await app();
      const bad = await request(server)
        .post('/v1/auth/challenge')
        .send({ address: aCircle().address })
        .expect(400);
      expect(bad.body.errors).toEqual([
        { path: 'address', message: 'must be a Stellar account address (G...)' },
      ]);

      const extra = await request(server)
        .post('/v1/auth/challenge')
        .send({ address: Keypair.random().publicKey(), admin: true })
        .expect(400);
      // An unknown key belongs to the body as a whole.
      expect(extra.body.errors).toEqual([
        { path: 'body', message: expect.stringContaining('admin') },
      ]);
    });

    it('rejects a verify transaction that is not base64', async () => {
      const res = await request(await app())
        .post('/v1/auth/verify')
        .send({ transaction: 'not base64!' })
        .expect(400);
      expect(res.body.errors).toEqual([{ path: 'transaction', message: 'must be base64 XDR' }]);
    });

    it('rejects bodies over 16kb with 413', async () => {
      const res = await request(await app())
        .post('/v1/auth/verify')
        .set('content-type', 'application/json')
        .send(JSON.stringify({ transaction: 'A'.repeat(20_000) }))
        .expect(413);
      expect(res.body).toMatchObject({ statusCode: 413, error: 'Payload Too Large' });
    });
  });

  describe('rate limits', () => {
    it('answers 429 with Retry-After and the standard body', async () => {
      const server = await app({ RATE_LIMIT_READS_PER_MINUTE: '2' });
      await request(server).get('/v1/groups').expect(200);
      await request(server).get('/v1/groups').expect(200);

      const res = await request(server).get('/v1/groups').expect(429);
      expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
      expect(res.body).toMatchObject({ statusCode: 429, error: 'Too Many Requests' });
    });

    it('applies the reads limit only to list and activity routes', async () => {
      const server = await app({ RATE_LIMIT_READS_PER_MINUTE: '1' });
      const wallet = Keypair.random().publicKey();
      for (let i = 0; i < 3; i++) {
        await request(server).get(`/v1/members/${wallet}`).expect(200);
      }
    });

    it('caps bursts on every route', async () => {
      const server = await app({ RATE_LIMIT_BURST_PER_SECOND: '2' });
      const wallet = Keypair.random().publicKey();
      await request(server).get(`/v1/members/${wallet}`).expect(200);
      await request(server).get(`/v1/members/${wallet}`).expect(200);
      const res = await request(server).get(`/v1/members/${wallet}`).expect(429);
      expect(res.headers['retry-after']).toBe('1');
    });

    it('never limits the health check', async () => {
      const server = await app({ RATE_LIMIT_BURST_PER_SECOND: '1', RATE_LIMIT_PER_MINUTE: '1' });
      for (let i = 0; i < 5; i++) await request(server).get('/health').expect(200);
    });
  });
});
