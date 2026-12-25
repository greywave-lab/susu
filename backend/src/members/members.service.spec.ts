import { Test } from '@nestjs/testing';
import { inMemoryRepositories } from '../../test/support/in-memory.repositories.js';
import {
  aChainEvent,
  aCircle,
  accountAddress,
  aCycle,
  aMember,
} from '../../test/support/builders.js';
import { FakeStorageGateway } from '../../test/support/fake-storage.gateway.js';
import type { Contribution } from '../domain/contribution.js';
import { ProfileViews } from '../profile/profile-views.js';
import { StorageGateway } from '../storage/storage-gateway.js';
import { MembersService } from './members.service.js';

const NO_REPUTATION = {
  circlesJoined: 0,
  circlesCompleted: 0,
  cyclesCompleted: 0,
  contributionsMade: 0,
  missedPayments: 0,
  payoutsReceived: 0,
};

describe('MembersService', () => {
  let service: MembersService;
  let repos: ReturnType<typeof inMemoryRepositories>;

  beforeEach(async () => {
    repos = inMemoryRepositories();
    const moduleRef = await Test.createTestingModule({
      providers: [
        MembersService,
        ProfileViews,
        { provide: StorageGateway, useValue: new FakeStorageGateway() },
        ...repos.providers,
      ],
    }).compile();
    service = moduleRef.get(MembersService);
  });

  it('returns empty lists and no profile for an unknown wallet', async () => {
    const wallet = accountAddress();

    expect(await service.getWallet(wallet)).toEqual({
      walletAddress: wallet,
      profile: null,
      circles: [],
      createdCircles: [],
      groupContractIds: [],
      reputation: NO_REPUTATION,
    });
  });

  it('lists the circles a wallet belongs to, with its membership in each', async () => {
    const wallet = accountAddress();
    const a = aCircle();
    const b = aCircle();
    await repos.circles.upsert(a);
    await repos.circles.upsert(b);
    await repos.circles.upsert(aCircle()); // not a member
    const inA = aMember({ circleAddress: a.address, walletAddress: wallet, position: 2 });
    const inB = aMember({ circleAddress: b.address, walletAddress: wallet, paidOut: true });
    await repos.members.upsert(inA);
    await repos.members.upsert(inB);

    const result = await service.getWallet(wallet);

    expect(result.circles).toHaveLength(2);
    expect(result.circles).toEqual(
      expect.arrayContaining([
        { ...a, membership: inA },
        { ...b, membership: inB },
      ]),
    );
  });

  it('lists the circles a wallet created, newest first', async () => {
    const wallet = accountAddress();
    const older = aCircle({
      initiatorAddress: wallet,
      createdAt: new Date('2026-12-01T00:00:00Z'),
    });
    const newer = aCircle({
      initiatorAddress: wallet,
      createdAt: new Date('2026-12-15T00:00:00Z'),
    });
    await repos.circles.upsert(older);
    await repos.circles.upsert(newer);

    expect((await service.getWallet(wallet)).createdCircles).toEqual([newer, older]);
  });

  it("includes the wallet's profile when it has one", async () => {
    const wallet = accountAddress();
    const user = await repos.users.upsert({ walletAddress: wallet, displayName: 'Ada' });

    expect((await service.getWallet(wallet)).profile).toEqual({ ...user, avatarUrl: null });
  });

  it("adds the avatar's public URL to the profile", async () => {
    const wallet = accountAddress();
    await repos.users.upsert({ walletAddress: wallet, avatarPath: `avatars/${wallet}/a.png` });

    expect((await service.getWallet(wallet)).profile?.avatarUrl).toBe(
      `https://storage.test/public/avatars/${wallet}/a.png`,
    );
  });

  it('lists every group contract it belongs to or created, once, newest first', async () => {
    const wallet = accountAddress();
    const joined = aCircle({ createdAt: new Date('2026-12-01T00:00:00Z') });
    const createdAndJoined = aCircle({
      initiatorAddress: wallet,
      createdAt: new Date('2026-12-10T00:00:00Z'),
    });
    const created = aCircle({
      initiatorAddress: wallet,
      createdAt: new Date('2026-12-20T00:00:00Z'),
    });
    for (const c of [joined, createdAndJoined, created]) await repos.circles.upsert(c);
    await repos.members.upsert(aMember({ circleAddress: joined.address, walletAddress: wallet }));
    await repos.members.upsert(
      aMember({ circleAddress: createdAndJoined.address, walletAddress: wallet }),
    );

    expect((await service.getWallet(wallet)).groupContractIds).toEqual([
      created.address,
      createdAndJoined.address,
      joined.address,
    ]);
  });

  describe('reputation', () => {
    const contribution = (overrides: Partial<Contribution>): Contribution => ({
      circleAddress: '',
      cycleNumber: 1,
      walletAddress: '',
      amount: '100',
      txHash: 'ab'.repeat(32),
      ledger: 1,
      createdAt: new Date('2026-12-18T00:00:00Z'),
      ...overrides,
    });

    it('counts circles, settled cycles paid into, contributions, misses and payouts', async () => {
      const wallet = accountAddress();
      const done = aCircle({ status: 'completed' });
      const running = aCircle({ status: 'active' });
      for (const c of [done, running]) await repos.circles.upsert(c);
      await repos.members.upsert(
        aMember({
          circleAddress: done.address,
          walletAddress: wallet,
          paidOut: true,
          missedCount: 1,
        }),
      );
      await repos.members.upsert(
        aMember({ circleAddress: running.address, walletAddress: wallet, missedCount: 2 }),
      );
      // done: cycles 1 and 2 settled, paid into both. running: cycle 1 settled
      // (paid), cycle 2 open (paid).
      await repos.cycles.upsert(aCycle({ circleAddress: done.address, number: 1, settled: true }));
      await repos.cycles.upsert(aCycle({ circleAddress: done.address, number: 2, settled: true }));
      await repos.cycles.upsert(
        aCycle({ circleAddress: running.address, number: 1, settled: true }),
      );
      await repos.cycles.upsert(aCycle({ circleAddress: running.address, number: 2 }));
      for (const [circle, cycle] of [
        [done.address, 1],
        [done.address, 2],
        [running.address, 1],
        [running.address, 2],
      ] as const) {
        await repos.contributions.record(
          contribution({ circleAddress: circle, cycleNumber: cycle, walletAddress: wallet }),
        );
      }
      // Someone else's payment doesn't count.
      await repos.contributions.record(
        contribution({ circleAddress: done.address, walletAddress: accountAddress() }),
      );

      expect((await service.getWallet(wallet)).reputation).toEqual({
        circlesJoined: 2,
        circlesCompleted: 1,
        cyclesCompleted: 3,
        contributionsMade: 4,
        missedPayments: 3,
        payoutsReceived: 1,
      });
    });
  });

  describe('getActivity', () => {
    it('merges the events of its joined and created circles, newest first', async () => {
      const wallet = accountAddress();
      const joined = aCircle();
      const created = aCircle({ initiatorAddress: wallet });
      const unrelated = aCircle();
      for (const c of [joined, created, unrelated]) await repos.circles.upsert(c);
      await repos.members.upsert(aMember({ circleAddress: joined.address, walletAddress: wallet }));
      const a = aChainEvent({ circleAddress: joined.address, ledger: 10 });
      const b = aChainEvent({ circleAddress: created.address, ledger: 20 });
      const other = aChainEvent({ circleAddress: unrelated.address, ledger: 30 });
      for (const e of [a, b, other]) await repos.events.record(e);

      expect(await service.getActivity(wallet, { limit: 50 })).toEqual([b, a]);
      expect(await service.getActivity(wallet, { limit: 1 })).toEqual([b]);
      expect(await service.getActivity(wallet, { limit: 50, before: 20 })).toEqual([a]);
    });

    it('is empty for a wallet with no circles', async () => {
      expect(await service.getActivity(accountAddress(), { limit: 50 })).toEqual([]);
    });
  });
});
