import { Controller, Get, type INestApplication } from '@nestjs/common';
import { Keypair } from '@stellar/stellar-sdk';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { SESSION_COOKIE } from '../src/auth/auth.constants.js';
import { envSchema } from '../src/config/env.schema.js';
import { CircleInitiatorOnly, CircleMembersOnly } from '../src/auth/decorators.js';
import { signChallenge, testEnv } from './support/auth.js';
import { aCircle, aMember } from './support/builders.js';
import type { inMemoryRepositories } from './support/in-memory.repositories.js';
import { createTestApp, type TestApp } from './support/test-app.js';

/** The rate limits the test app runs with (the env defaults). */
const limits = envSchema.parse(testEnv());

/** Test-only routes protected by the circle guards. */
@Controller('test-circles')
class GuardedController {
  @Get(':address/members-only')
  @CircleMembersOnly()
  membersOnly() {
    return { ok: true };
  }

  @Get(':address/initiator-only')
  @CircleInitiatorOnly()
  initiatorOnly() {
    return { ok: true };
  }
}

/** The Set-Cookie header for the session cookie, if any. */
function sessionCookieHeader(response: request.Response): string | undefined {
  const raw = response.headers['set-cookie'] as unknown as string[] | undefined;
  return raw?.find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));
}

describe('Wallet sign-in (e2e)', () => {
  let testApp: TestApp;
  let app: INestApplication<App>;
  let repos: ReturnType<typeof inMemoryRepositories>;

  beforeEach(async () => {
    testApp = await createTestApp({ controllers: [GuardedController] });
    ({ app, repos } = testApp);
  });

  afterEach(async () => {
    await testApp.close();
  });

  /** Runs the full challenge → sign → verify flow and returns the cookie. */
  async function signIn(wallet: Keypair): Promise<string> {
    const { body } = await request(app.getHttpServer())
      .post('/v1/auth/challenge')
      .send({ address: wallet.publicKey() })
      .expect(200);
    const response = await request(app.getHttpServer())
      .post('/v1/auth/verify')
      .send({ transaction: signChallenge(body.transaction, wallet) })
      .expect(200);
    const cookie = sessionCookieHeader(response);
    if (!cookie) throw new Error('no session cookie was set');
    return cookie.split(';')[0];
  }

  describe('POST /auth/challenge', () => {
    it('returns a transaction to sign, its network and expiry', async () => {
      const { body } = await request(app.getHttpServer())
        .post('/v1/auth/challenge')
        .send({ address: Keypair.random().publicKey() })
        .expect(200);

      expect(typeof body.transaction).toBe('string');
      expect(body.networkPassphrase).toBe('Test SDF Network ; September 2015');
      expect(new Date(body.expiresAt).getTime()).toBeGreaterThan(Date.now());
    });

    it('400s for something that is not an account address', () => {
      return request(app.getHttpServer())
        .post('/v1/auth/challenge')
        .send({ address: aCircle().address })
        .expect(400);
    });
  });

  describe('POST /auth/verify', () => {
    it('sets an httpOnly, Secure, SameSite=Lax session cookie and creates the user', async () => {
      const wallet = Keypair.random();
      const { body: challenge } = await request(app.getHttpServer())
        .post('/v1/auth/challenge')
        .send({ address: wallet.publicKey() });

      const response = await request(app.getHttpServer())
        .post('/v1/auth/verify')
        .send({ transaction: signChallenge(challenge.transaction, wallet) })
        .expect(200);

      const cookie = sessionCookieHeader(response) ?? '';
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/Secure/i);
      expect(cookie).toMatch(/SameSite=Lax/i);
      expect(cookie).toMatch(/Path=\//);
      expect(response.body.walletAddress).toBe(wallet.publicKey());
      expect(await repos.users.findByWallet(wallet.publicKey())).not.toBeNull();
    });

    it('401s for a challenge signed by the wrong key, and sets no cookie', async () => {
      const wallet = Keypair.random();
      const { body: challenge } = await request(app.getHttpServer())
        .post('/v1/auth/challenge')
        .send({ address: wallet.publicKey() });

      const response = await request(app.getHttpServer())
        .post('/v1/auth/verify')
        .send({ transaction: signChallenge(challenge.transaction, Keypair.random()) })
        .expect(401);

      expect(sessionCookieHeader(response)).toBeUndefined();
    });

    it('401s when a signed challenge is replayed', async () => {
      const wallet = Keypair.random();
      const { body: challenge } = await request(app.getHttpServer())
        .post('/v1/auth/challenge')
        .send({ address: wallet.publicKey() });
      const signed = signChallenge(challenge.transaction, wallet);

      await request(app.getHttpServer())
        .post('/v1/auth/verify')
        .send({ transaction: signed })
        .expect(200);
      await request(app.getHttpServer())
        .post('/v1/auth/verify')
        .send({ transaction: signed })
        .expect(401);
    });

    it('400s without a transaction', () => {
      return request(app.getHttpServer()).post('/v1/auth/verify').send({}).expect(400);
    });
  });

  describe('session', () => {
    it('GET /auth/me returns the signed-in wallet', async () => {
      const wallet = Keypair.random();
      const cookie = await signIn(wallet);

      const { body } = await request(app.getHttpServer())
        .get('/v1/auth/me')
        .set('Cookie', cookie)
        .expect(200);

      expect(body.walletAddress).toBe(wallet.publicKey());
      expect(body.profile.walletAddress).toBe(wallet.publicKey());
    });

    it('GET /auth/me 401s without a session', () => {
      return request(app.getHttpServer()).get('/v1/auth/me').expect(401);
    });

    it("GET /me returns the signed-in wallet's circles", async () => {
      const wallet = Keypair.random();
      const circle = aCircle({ initiatorAddress: wallet.publicKey() });
      await repos.circles.upsert(circle);
      const cookie = await signIn(wallet);

      const { body } = await request(app.getHttpServer())
        .get('/v1/me')
        .set('Cookie', cookie)
        .expect(200);

      expect(body.walletAddress).toBe(wallet.publicKey());
      expect(body.createdCircles).toHaveLength(1);
    });

    it('POST /auth/logout clears the cookie', async () => {
      const response = await request(app.getHttpServer()).post('/v1/auth/logout').expect(204);

      const cookie = sessionCookieHeader(response) ?? '';
      expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970/);
    });
  });

  describe('circle guards', () => {
    it('lets members through and forbids non-members', async () => {
      const member = Keypair.random();
      const outsider = Keypair.random();
      const circle = aCircle();
      await repos.circles.upsert(circle);
      await repos.members.upsert(
        aMember({ circleAddress: circle.address, walletAddress: member.publicKey() }),
      );
      const path = `/v1/test-circles/${circle.address}/members-only`;

      await request(app.getHttpServer())
        .get(path)
        .set('Cookie', await signIn(member))
        .expect(200);
      await request(app.getHttpServer())
        .get(path)
        .set('Cookie', await signIn(outsider))
        .expect(403);
      await request(app.getHttpServer()).get(path).expect(401);
    });

    it('lets the initiator through and forbids everyone else', async () => {
      const initiator = Keypair.random();
      const circle = aCircle({ initiatorAddress: initiator.publicKey() });
      await repos.circles.upsert(circle);
      const path = `/v1/test-circles/${circle.address}/initiator-only`;

      await request(app.getHttpServer())
        .get(path)
        .set('Cookie', await signIn(initiator))
        .expect(200);
      await request(app.getHttpServer())
        .get(path)
        .set('Cookie', await signIn(Keypair.random()))
        .expect(403);
    });
  });

  describe('rate limits', () => {
    it(`allows ${limits.RATE_LIMIT_CHALLENGE_PER_MINUTE} challenges a minute per client, then 429s`, async () => {
      const address = Keypair.random().publicKey();
      for (let i = 0; i < limits.RATE_LIMIT_CHALLENGE_PER_MINUTE; i++) {
        await request(app.getHttpServer()).post('/v1/auth/challenge').send({ address }).expect(200);
      }
      await request(app.getHttpServer()).post('/v1/auth/challenge').send({ address }).expect(429);
    });

    it(`allows ${limits.RATE_LIMIT_VERIFY_PER_MINUTE} verify attempts a minute per client, then 429s`, async () => {
      for (let i = 0; i < limits.RATE_LIMIT_VERIFY_PER_MINUTE; i++) {
        await request(app.getHttpServer())
          .post('/v1/auth/verify')
          .send({ transaction: 'AAAA' })
          .expect(401);
      }
      await request(app.getHttpServer())
        .post('/v1/auth/verify')
        .send({ transaction: 'AAAA' })
        .expect(429);
    });

    it('leaves other routes on the looser global limit', async () => {
      for (let i = 0; i < limits.RATE_LIMIT_VERIFY_PER_MINUTE + 1; i++) {
        await request(app.getHttpServer()).get('/v1/groups').expect(200);
      }
    });
  });
});
