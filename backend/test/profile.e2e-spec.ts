import type { INestApplication } from '@nestjs/common';
import { Keypair } from '@stellar/stellar-sdk';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { signIn } from './support/session.js';
import { createTestApp, type TestApp } from './support/test-app.js';

// The signed-in wallet's own profile: display name, and the avatar through a
// signed upload URL (Supabase Storage, faked here).
describe('Profile API (e2e)', () => {
  let testApp: TestApp;
  let app: INestApplication<App>;
  let wallet: Keypair;
  let cookie: string;

  async function start(env: Record<string, string> = {}) {
    testApp = await createTestApp({}, undefined, env);
    ({ app } = testApp);
    wallet = Keypair.random();
    cookie = await signIn(app, wallet);
  }

  afterEach(async () => {
    await testApp.close();
  });

  const avatarPathOf = (address: string) => new RegExp(`^avatars/${address}/[0-9a-f-]{36}\\.png$`);

  describe('PATCH /me/profile', () => {
    beforeEach(() => start());

    it('sets the display name, trimmed, and returns the profile', async () => {
      const { body } = await request(app.getHttpServer())
        .patch('/v1/me/profile')
        .set('Cookie', cookie)
        .send({ displayName: '  Ada  ' })
        .expect(200);

      expect(body).toMatchObject({
        walletAddress: wallet.publicKey(),
        displayName: 'Ada',
        avatarUrl: null,
      });
      const me = await request(app.getHttpServer()).get('/v1/me').set('Cookie', cookie);
      expect(me.body.profile.displayName).toBe('Ada');
    });

    it('clears it with null', async () => {
      const server = app.getHttpServer();
      await request(server)
        .patch('/v1/me/profile')
        .set('Cookie', cookie)
        .send({ displayName: 'A' });

      const { body } = await request(server)
        .patch('/v1/me/profile')
        .set('Cookie', cookie)
        .send({ displayName: null })
        .expect(200);

      expect(body.displayName).toBeNull();
    });

    it.each([
      ['empty', { displayName: '   ' }],
      ['too long', { displayName: 'x'.repeat(41) }],
      ['control characters', { displayName: 'Ada\u0007' }],
      ['missing', {}],
      ['unknown fields', { displayName: 'Ada', avatarPath: 'x' }],
    ])('rejects a %s name with 400', async (_case, body) => {
      await request(app.getHttpServer())
        .patch('/v1/me/profile')
        .set('Cookie', cookie)
        .send(body)
        .expect(400);
    });

    it('401s without a session', () => {
      return request(app.getHttpServer())
        .patch('/v1/me/profile')
        .send({ displayName: 'Ada' })
        .expect(401);
    });
  });

  describe('avatar', () => {
    beforeEach(() => start());

    it('signs an upload, then sets it as the avatar with its public URL', async () => {
      const server = app.getHttpServer();
      const upload = await request(server)
        .post('/v1/me/avatar/upload-url')
        .set('Cookie', cookie)
        .send({ contentType: 'image/png', size: 50_000 })
        .expect(200);
      expect(upload.body).toMatchObject({
        uploadUrl: expect.stringContaining(upload.body.path),
        token: 'tok',
        expiresAt: expect.any(String),
      });
      expect(upload.body.path).toMatch(avatarPathOf(wallet.publicKey()));

      const { body } = await request(server)
        .post('/v1/me/avatar')
        .set('Cookie', cookie)
        .send({ path: upload.body.path })
        .expect(200);

      expect(body.avatarPath).toBe(upload.body.path);
      expect(body.avatarUrl).toBe(`https://storage.test/public/${upload.body.path}`);
      const me = await request(server).get('/v1/auth/me').set('Cookie', cookie);
      expect(me.body.profile.avatarUrl).toBe(body.avatarUrl);
    });

    it('rejects unsupported types and files over 2 MiB', async () => {
      const server = app.getHttpServer();
      for (const body of [
        { contentType: 'image/gif', size: 10 },
        { contentType: 'image/png', size: 2 * 1024 * 1024 + 1 },
        { contentType: 'image/png', size: 0 },
      ]) {
        await request(server)
          .post('/v1/me/avatar/upload-url')
          .set('Cookie', cookie)
          .send(body)
          .expect(400);
      }
    });

    it("rejects a path from another wallet's folder", async () => {
      const other = `avatars/${Keypair.random().publicKey()}/0f8fad5b-d9cb-469f-a165-70867728950e.png`;

      const { body } = await request(app.getHttpServer())
        .post('/v1/me/avatar')
        .set('Cookie', cookie)
        .send({ path: other })
        .expect(400);

      expect(body.errors).toEqual([expect.objectContaining({ path: 'path' })]);
    });

    it('removes the avatar and deletes the file', async () => {
      const server = app.getHttpServer();
      const upload = await request(server)
        .post('/v1/me/avatar/upload-url')
        .set('Cookie', cookie)
        .send({ contentType: 'image/png', size: 10 });
      await request(server)
        .post('/v1/me/avatar')
        .set('Cookie', cookie)
        .send({ path: upload.body.path })
        .expect(200);

      const { body } = await request(server)
        .delete('/v1/me/avatar')
        .set('Cookie', cookie)
        .expect(200);

      expect(body).toMatchObject({ avatarPath: null, avatarUrl: null });
      expect(testApp.storage.removed).toEqual([upload.body.path]);
    });

    it('answers 503 on every avatar route when storage is not configured', async () => {
      testApp.storage.configured = false;
      const server = app.getHttpServer();

      const upload = await request(server)
        .post('/v1/me/avatar/upload-url')
        .set('Cookie', cookie)
        .send({ contentType: 'image/png', size: 10 })
        .expect(503);
      expect(upload.body).toEqual({
        statusCode: 503,
        error: 'Service Unavailable',
        message: 'Avatar uploads are not configured',
      });
      await request(server)
        .post('/v1/me/avatar')
        .set('Cookie', cookie)
        .send({ path: `avatars/${wallet.publicKey()}/x.png` })
        .expect(503);
      await request(server).delete('/v1/me/avatar').set('Cookie', cookie).expect(503);
    });

    it('401s without a session', async () => {
      const server = app.getHttpServer();
      await request(server)
        .post('/v1/me/avatar/upload-url')
        .send({ contentType: 'image/png', size: 10 })
        .expect(401);
      await request(server).delete('/v1/me/avatar').expect(401);
    });
  });

  describe('rate limits', () => {
    it('caps upload URLs with the uploads limit', async () => {
      await start({ RATE_LIMIT_UPLOADS_PER_MINUTE: '1' });
      const server = app.getHttpServer();
      const send = () =>
        request(server)
          .post('/v1/me/avatar/upload-url')
          .set('Cookie', cookie)
          .send({ contentType: 'image/png', size: 10 });

      await send().expect(200);
      const limited = await send().expect(429);
      expect(limited.headers['retry-after']).toBeDefined();
    });

    it('caps profile changes with the writes limit', async () => {
      await start({ RATE_LIMIT_WRITES_PER_MINUTE: '1' });
      const server = app.getHttpServer();
      const send = () =>
        request(server).patch('/v1/me/profile').set('Cookie', cookie).send({ displayName: 'A' });

      await send().expect(200);
      await send().expect(429);
    });
  });
});
