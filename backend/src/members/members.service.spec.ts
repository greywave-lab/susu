import { Test } from '@nestjs/testing';
import { inMemoryRepositories } from '../../test/support/in-memory.repositories.js';
import { aCircle, accountAddress, aMember } from '../../test/support/builders.js';
import { MembersService } from './members.service.js';

describe('MembersService', () => {
  let service: MembersService;
  let repos: ReturnType<typeof inMemoryRepositories>;

  beforeEach(async () => {
    repos = inMemoryRepositories();
    const moduleRef = await Test.createTestingModule({
      providers: [MembersService, ...repos.providers],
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

    expect((await service.getWallet(wallet)).profile).toEqual(user);
  });
});
