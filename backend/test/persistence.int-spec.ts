import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { PrismaAuthChallengeRepository } from '../src/persistence/prisma/prisma-auth-challenge.repository.js';
import { PrismaChainEventRepository } from '../src/persistence/prisma/prisma-chain-event.repository.js';
import { PrismaCircleRepository } from '../src/persistence/prisma/prisma-circle.repository.js';
import { PrismaContributionRepository } from '../src/persistence/prisma/prisma-contribution.repository.js';
import { PrismaCycleRepository } from '../src/persistence/prisma/prisma-cycle.repository.js';
import { PrismaIndexerCursorRepository } from '../src/persistence/prisma/prisma-indexer-cursor.repository.js';
import { PrismaInviteRepository } from '../src/persistence/prisma/prisma-invite.repository.js';
import { PrismaTransactor } from '../src/persistence/prisma/prisma-transactor.js';
import { PrismaMemberRepository } from '../src/persistence/prisma/prisma-member.repository.js';
import { PrismaUserRepository } from '../src/persistence/prisma/prisma-user.repository.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { aChainEvent, aCircle, accountAddress, aCycle, aMember } from './support/builders.js';

// The Prisma repositories against a real, migrated Postgres. Needs
// DATABASE_URL (run `npm run test:integration`); CI doesn't run these.
// Every row is created with random addresses and deleted afterwards, so it
// is safe to run against a development database.
describe('Prisma repositories (integration)', () => {
  let prisma: PrismaService;
  const circleAddresses: string[] = [];
  const wallets: string[] = [];
  const streams: string[] = [];
  const nonces: string[] = [];

  beforeAll(async () => {
    const config = { get: () => process.env.DATABASE_URL } as unknown as ConfigService;
    prisma = new PrismaService(config as never);
    await prisma.onModuleInit();
  });

  afterAll(async () => {
    await prisma.circle.deleteMany({ where: { address: { in: circleAddresses } } });
    await prisma.user.deleteMany({ where: { walletAddress: { in: wallets } } });
    await prisma.indexerCursor.deleteMany({ where: { stream: { in: streams } } });
    await prisma.authChallenge.deleteMany({ where: { nonce: { in: nonces } } });
    await prisma.onModuleDestroy();
  });

  /** A circle row (and its initiator user) that afterAll cleans up. */
  async function seedCircle(overrides = {}) {
    const circle = aCircle(overrides);
    circleAddresses.push(circle.address);
    wallets.push(circle.initiatorAddress);
    await new PrismaCircleRepository(prisma).upsert(circle);
    return circle;
  }

  it('circles: upsert creates the initiator and round-trips every field', async () => {
    const circle = await seedCircle({
      contributionAmount: '170141183460469231731687303715884105727',
    });
    const repo = new PrismaCircleRepository(prisma);

    expect(await repo.findByAddress(circle.address)).toEqual(circle);
    expect(
      await new PrismaUserRepository(prisma).findByWallet(circle.initiatorAddress),
    ).not.toBeNull();

    await repo.upsert({ ...circle, status: 'active', currentCycle: 1 });
    expect((await repo.findByAddress(circle.address))?.status).toBe('active');
    expect(await repo.listByInitiator(circle.initiatorAddress)).toHaveLength(1);
    expect(await repo.listByAddresses([circle.address])).toHaveLength(1);
  });

  it('members: upsert, list in rotation order, remove', async () => {
    const circle = await seedCircle();
    const repo = new PrismaMemberRepository(prisma);
    const second = aMember({ circleAddress: circle.address, position: 1 });
    const first = aMember({ circleAddress: circle.address, position: 0 });
    wallets.push(first.walletAddress, second.walletAddress);

    await repo.upsert(second);
    await repo.upsert(first);
    expect(await repo.listByCircle(circle.address)).toEqual([first, second]);
    expect(await repo.listByWallet(first.walletAddress)).toEqual([first]);

    await repo.remove(circle.address, second.walletAddress);
    expect(await repo.listByCircle(circle.address)).toEqual([first]);
  });

  it('cycles and contributions: upsert and idempotent record', async () => {
    const circle = await seedCircle();
    const cycles = new PrismaCycleRepository(prisma);
    const cycle = aCycle({ circleAddress: circle.address });
    await cycles.upsert(cycle);
    await cycles.upsert({ ...cycle, settled: true, payout: '300' });
    expect(await cycles.listByCircle(circle.address)).toEqual([
      { ...cycle, settled: true, payout: '300' },
    ]);

    const contributions = new PrismaContributionRepository(prisma);
    const contribution = {
      circleAddress: circle.address,
      cycleNumber: 1,
      walletAddress: accountAddress(),
      amount: '100',
      txHash: 'ab'.repeat(32),
      ledger: 5,
      createdAt: new Date('2026-12-18T00:00:00Z'),
    };
    await contributions.record(contribution);
    await contributions.record(contribution);
    expect(await contributions.listByCycle(circle.address, 1)).toEqual([contribution]);
    expect(await contributions.listByWallet(contribution.walletAddress)).toEqual([contribution]);
    expect(await contributions.listByWallet(accountAddress())).toEqual([]);
  });

  it('chain events: recording the same event twice is a no-op', async () => {
    const circle = await seedCircle();
    const repo = new PrismaChainEventRepository(prisma);
    const event = aChainEvent({
      contractAddress: circle.address,
      circleAddress: circle.address,
      topics: ['G...'],
      data: { position: 1, stake: '100' },
    });

    expect(await repo.record(event)).toBe(true);
    expect(await repo.record(event)).toBe(false);
    expect(await repo.listByCircle(circle.address, 10)).toEqual([event]);
  });

  it('chain events: lists several circles newest first, paging back by ledger', async () => {
    const [a, b] = [await seedCircle(), await seedCircle()];
    const repo = new PrismaChainEventRepository(prisma);
    const old = aChainEvent({ contractAddress: a.address, circleAddress: a.address, ledger: 10 });
    const mid = aChainEvent({ contractAddress: b.address, circleAddress: b.address, ledger: 20 });
    const recent = aChainEvent({
      contractAddress: a.address,
      circleAddress: a.address,
      ledger: 30,
    });
    for (const event of [old, mid, recent]) await repo.record(event);

    expect(await repo.listByCircles([a.address, b.address], 10)).toEqual([recent, mid, old]);
    expect(await repo.listByCircles([a.address, b.address], 1)).toEqual([recent]);
    expect(await repo.listByCircles([a.address, b.address], 10, 30)).toEqual([mid, old]);
    expect(await repo.listByCircles([], 10)).toEqual([]);
  });

  it('users: upsert leaves omitted fields unchanged', async () => {
    const wallet = accountAddress();
    wallets.push(wallet);
    const repo = new PrismaUserRepository(prisma);

    await repo.upsert({ walletAddress: wallet, displayName: 'Ada', avatarPath: 'avatars/a.png' });
    const updated = await repo.upsert({ walletAddress: wallet, displayName: 'Ada L.' });

    expect(updated.displayName).toBe('Ada L.');
    expect(updated.avatarPath).toBe('avatars/a.png');
  });

  it('indexer cursors: save and read back', async () => {
    const stream = `test-${accountAddress()}`;
    streams.push(stream);
    const repo = new PrismaIndexerCursorRepository(prisma);

    expect(await repo.get(stream)).toBeNull();
    await repo.save({ stream, cursor: 'abc', lastLedger: 42 });
    await repo.save({ stream, cursor: 'def', lastLedger: 43 });
    expect(await repo.get(stream)).toEqual({ stream, cursor: 'def', lastLedger: 43 });
  });

  it('auth challenges: consume succeeds once, only for the right wallet, before expiry', async () => {
    const repo = new PrismaAuthChallengeRepository(prisma);
    const wallet = accountAddress();
    const now = new Date();
    const live = { nonce: randomUUID(), walletAddress: wallet, expiresAt: new Date(+now + 60_000) };
    const expired = { nonce: randomUUID(), walletAddress: wallet, expiresAt: new Date(+now - 1) };
    nonces.push(live.nonce, expired.nonce);
    await repo.create(live);
    await repo.create(expired);

    expect(await repo.consume(live.nonce, accountAddress(), now)).toBe(false);
    expect(await repo.consume(expired.nonce, wallet, now)).toBe(false);
    // Two concurrent attempts with the same challenge: exactly one wins.
    const results = await Promise.all([
      repo.consume(live.nonce, wallet, now),
      repo.consume(live.nonce, wallet, now),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it('circles: round-trips firstDue and inviteOnly, and the public list hides invite-only', async () => {
    const circle = await seedCircle({
      firstDue: new Date('2027-01-05T09:00:00Z'),
      inviteOnly: true,
    });
    const repo = new PrismaCircleRepository(prisma);

    expect(await repo.findByAddress(circle.address)).toEqual(circle);
    const listed = await repo.list({ limit: 100, offset: 0 });
    expect(listed.some((c) => c.address === circle.address)).toBe(false);
    expect(await repo.listAddresses()).toContain(circle.address);
  });

  it('invites: invite, revoke and re-invite', async () => {
    const circle = await seedCircle({ inviteOnly: true });
    const repo = new PrismaInviteRepository(prisma);
    const wallet = accountAddress();

    await repo.invite(circle.address, wallet, new Date('2026-12-20T00:00:00Z'));
    expect((await repo.listActive(circle.address)).map((i) => i.walletAddress)).toEqual([wallet]);
    await repo.revoke(circle.address, wallet, new Date('2026-12-21T00:00:00Z'));
    expect(await repo.listActive(circle.address)).toEqual([]);
    await repo.invite(circle.address, wallet, new Date('2026-12-22T00:00:00Z'));
    expect(await repo.listActive(circle.address)).toHaveLength(1);
  });

  it('transactor: repository writes inside run roll back together on failure', async () => {
    const circle = await seedCircle();
    const events = new PrismaChainEventRepository(prisma);
    const circles = new PrismaCircleRepository(prisma);
    const event = aChainEvent({ circleAddress: circle.address, contractAddress: circle.address });

    await expect(
      new PrismaTransactor(prisma).run(async () => {
        await events.record(event);
        await circles.upsert({ ...circle, status: 'active' });
        throw new Error('projection failed');
      }),
    ).rejects.toThrow('projection failed');

    expect(await events.listByCircle(circle.address, 10)).toEqual([]);
    expect((await circles.findByAddress(circle.address))?.status).toBe('forming');

    await new PrismaTransactor(prisma).run(() => events.record(event));
    expect(await events.listByCircle(circle.address, 10)).toHaveLength(1);
  });
});
