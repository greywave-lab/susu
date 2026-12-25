import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { aChainEvent, aCircle, accountAddress, aCycle, aMember } from './support/builders.js';
import type { inMemoryRepositories } from './support/in-memory.repositories.js';
import { createTestApp, type TestApp } from './support/test-app.js';

// The read endpoints added for the webapp: a circle's members and cycles, a
// wallet's activity feed, group contract IDs and reputation.
describe('Groups and members read API (e2e)', () => {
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

  describe('GET /groups/:address/members', () => {
    it('returns the members in rotation order', async () => {
      const circle = aCircle();
      await repos.circles.upsert(circle);
      const second = aMember({ circleAddress: circle.address, position: 1 });
      const first = aMember({ circleAddress: circle.address, position: 0 });
      await repos.members.upsert(second);
      await repos.members.upsert(first);

      const { body } = await request(app.getHttpServer())
        .get(`/v1/groups/${circle.address}/members`)
        .expect(200);

      expect(body.map((m: { walletAddress: string }) => m.walletAddress)).toEqual([
        first.walletAddress,
        second.walletAddress,
      ]);
      expect(body[0].stake).toBe('1000000000');
    });

    it('404s for an unknown circle and 400s for a bad address', async () => {
      await request(app.getHttpServer()).get(`/v1/groups/${aCircle().address}/members`).expect(404);
      await request(app.getHttpServer()).get('/v1/groups/nope/members').expect(400);
    });
  });

  describe('GET /groups/:address/cycles', () => {
    it('returns the cycles oldest first, with ISO dates', async () => {
      const circle = aCircle();
      await repos.circles.upsert(circle);
      await repos.cycles.upsert(aCycle({ circleAddress: circle.address, number: 2 }));
      await repos.cycles.upsert(aCycle({ circleAddress: circle.address, number: 1 }));

      const { body } = await request(app.getHttpServer())
        .get(`/v1/groups/${circle.address}/cycles`)
        .expect(200);

      expect(body.map((c: { number: number }) => c.number)).toEqual([1, 2]);
      expect(body[0].deadline).toBe('2026-12-25T10:00:00.000Z');
    });

    it('404s for an unknown circle', () => {
      return request(app.getHttpServer()).get(`/v1/groups/${aCircle().address}/cycles`).expect(404);
    });
  });

  describe('GET /members/:address', () => {
    it('includes group contract IDs and reputation', async () => {
      const wallet = accountAddress();
      const circle = aCircle({ status: 'completed' });
      await repos.circles.upsert(circle);
      await repos.members.upsert(
        aMember({ circleAddress: circle.address, walletAddress: wallet, missedCount: 1 }),
      );

      const { body } = await request(app.getHttpServer()).get(`/v1/members/${wallet}`).expect(200);

      expect(body.groupContractIds).toEqual([circle.address]);
      expect(body.reputation).toEqual({
        circlesJoined: 1,
        circlesCompleted: 1,
        cyclesCompleted: 0,
        contributionsMade: 0,
        missedPayments: 1,
        payoutsReceived: 0,
      });
    });

    it('returns the profile with its avatar URL', async () => {
      const wallet = accountAddress();
      await repos.users.upsert({ walletAddress: wallet, avatarPath: `avatars/${wallet}/a.png` });

      const { body } = await request(app.getHttpServer()).get(`/v1/members/${wallet}`).expect(200);

      expect(body.profile.avatarUrl).toBe(`https://storage.test/public/avatars/${wallet}/a.png`);
    });
  });

  describe('GET /members/:address/activity', () => {
    it("returns the events of the wallet's circles, newest first, paging with before", async () => {
      const wallet = accountAddress();
      const circle = aCircle({ initiatorAddress: wallet });
      await repos.circles.upsert(circle);
      const older = aChainEvent({ circleAddress: circle.address, ledger: 10 });
      const newer = aChainEvent({ circleAddress: circle.address, ledger: 20 });
      await repos.events.record(older);
      await repos.events.record(newer);
      await repos.events.record(aChainEvent({ circleAddress: aCircle().address, ledger: 30 }));

      const all = await request(app.getHttpServer())
        .get(`/v1/members/${wallet}/activity`)
        .expect(200);
      const page = await request(app.getHttpServer())
        .get(`/v1/members/${wallet}/activity?before=20&limit=10`)
        .expect(200);

      expect(all.body.map((e: { txHash: string }) => e.txHash)).toEqual([
        newer.txHash,
        older.txHash,
      ]);
      expect(page.body.map((e: { txHash: string }) => e.txHash)).toEqual([older.txHash]);
    });

    it('validates the address, limit and before', async () => {
      const server = app.getHttpServer();
      await request(server).get('/v1/members/nope/activity').expect(400);
      const wallet = accountAddress();
      await request(server).get(`/v1/members/${wallet}/activity?limit=0`).expect(400);
      const { body } = await request(server)
        .get(`/v1/members/${wallet}/activity?before=-1`)
        .expect(400);
      expect(body.errors).toEqual([expect.objectContaining({ path: 'before' })]);
    });
  });
});
