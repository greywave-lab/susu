import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { aChainEvent, aCircle, accountAddress, aMember } from './support/builders.js';
import type { inMemoryRepositories } from './support/in-memory.repositories.js';
import { createTestApp, type TestApp } from './support/test-app.js';

// The public read API end to end, with the repositories bound to in-memory
// fakes instead of Prisma, so no database is needed.
describe('HTTP API (e2e)', () => {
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

  describe('GET /groups', () => {
    it('lists circles newest first, with amounts as strings', async () => {
      const older = aCircle({ createdAt: new Date('2026-12-01T00:00:00Z') });
      const newer = aCircle({ createdAt: new Date('2026-12-15T00:00:00Z') });
      await repos.circles.upsert(older);
      await repos.circles.upsert(newer);

      const { body } = await request(app.getHttpServer()).get('/v1/groups').expect(200);

      expect(body.map((c: { address: string }) => c.address)).toEqual([
        newer.address,
        older.address,
      ]);
      expect(body[0].contributionAmount).toBe('1000000000');
    });

    it('applies limit and offset', async () => {
      for (let i = 0; i < 3; i++) await repos.circles.upsert(aCircle());

      const { body } = await request(app.getHttpServer())
        .get('/v1/groups?limit=2&offset=2')
        .expect(200);

      expect(body).toHaveLength(1);
    });

    it('rejects an invalid limit with 400', () => {
      return request(app.getHttpServer()).get('/v1/groups?limit=500').expect(400);
    });
  });

  describe('GET /groups/:address', () => {
    it('returns the circle with its members and cycles', async () => {
      const circle = aCircle();
      await repos.circles.upsert(circle);
      await repos.members.upsert(aMember({ circleAddress: circle.address }));

      const { body } = await request(app.getHttpServer())
        .get(`/v1/groups/${circle.address}`)
        .expect(200);

      expect(body.address).toBe(circle.address);
      expect(body.members).toHaveLength(1);
      expect(body.cycles).toEqual([]);
    });

    it('404s for an unknown circle', () => {
      return request(app.getHttpServer()).get(`/v1/groups/${aCircle().address}`).expect(404);
    });

    it('400s for something that is not a contract address', () => {
      return request(app.getHttpServer()).get('/v1/groups/123').expect(400);
    });
  });

  describe('GET /groups/:address/activity', () => {
    it("returns the circle's events, newest first", async () => {
      const circle = aCircle();
      await repos.circles.upsert(circle);
      await repos.events.record(aChainEvent({ circleAddress: circle.address, ledger: 1 }));
      await repos.events.record(aChainEvent({ circleAddress: circle.address, ledger: 2 }));

      const { body } = await request(app.getHttpServer())
        .get(`/v1/groups/${circle.address}/activity?limit=1`)
        .expect(200);

      expect(body).toHaveLength(1);
      expect(body[0].ledger).toBe(2);
    });
  });

  describe('GET /groups/:address/invites', () => {
    it("returns the circle's active invites", async () => {
      const circle = aCircle({ inviteOnly: true });
      await repos.circles.upsert(circle);
      const wallet = accountAddress();
      await repos.invites.invite(circle.address, wallet, new Date('2026-12-20T00:00:00Z'));

      const { body } = await request(app.getHttpServer())
        .get(`/v1/groups/${circle.address}/invites`)
        .expect(200);

      expect(body).toEqual([{ walletAddress: wallet, invitedAt: '2026-12-20T00:00:00.000Z' }]);
    });

    it('leaves invite-only circles out of GET /groups', async () => {
      await repos.circles.upsert(aCircle({ inviteOnly: true }));

      const { body } = await request(app.getHttpServer()).get('/v1/groups').expect(200);

      expect(body).toEqual([]);
    });
  });

  describe('GET /members/:address', () => {
    it("returns the wallet's circles, created circles and profile", async () => {
      const wallet = accountAddress();
      const circle = aCircle({ initiatorAddress: wallet });
      await repos.circles.upsert(circle);
      await repos.members.upsert(aMember({ circleAddress: circle.address, walletAddress: wallet }));

      const { body } = await request(app.getHttpServer()).get(`/v1/members/${wallet}`).expect(200);

      expect(body.walletAddress).toBe(wallet);
      expect(body.profile).toBeNull();
      expect(body.circles).toHaveLength(1);
      expect(body.circles[0].membership.walletAddress).toBe(wallet);
      expect(body.createdCircles).toHaveLength(1);
    });

    it('400s for something that is not an account address', () => {
      return request(app.getHttpServer()).get(`/v1/members/${aCircle().address}`).expect(400);
    });
  });
});
