import type { AuthChallenge } from '../../src/domain/auth-challenge.js';
import type { ChainEvent } from '../../src/domain/chain-event.js';
import type { Circle } from '../../src/domain/circle.js';
import type { Contribution } from '../../src/domain/contribution.js';
import type { Cycle } from '../../src/domain/cycle.js';
import type { IndexerCursor } from '../../src/domain/indexer-cursor.js';
import type { Member } from '../../src/domain/member.js';
import type { User, UserProfile } from '../../src/domain/user.js';
import { DatabaseHealth } from '../../src/health/database-health.js';
import { AuthChallengeRepository } from '../../src/repositories/auth-challenge.repository.js';
import { ChainEventRepository } from '../../src/repositories/chain-event.repository.js';
import {
  CircleRepository,
  type ListCirclesParams,
} from '../../src/repositories/circle.repository.js';
import { ContributionRepository } from '../../src/repositories/contribution.repository.js';
import { CycleRepository } from '../../src/repositories/cycle.repository.js';
import { IndexerCursorRepository } from '../../src/repositories/indexer-cursor.repository.js';
import { InviteRepository } from '../../src/repositories/invite.repository.js';
import { Transactor } from '../../src/repositories/transactor.js';
import type { CircleInvite } from '../../src/domain/circle-invite.js';
import { MemberRepository } from '../../src/repositories/member.repository.js';
import { UserRepository } from '../../src/repositories/user.repository.js';

// In-memory implementations of the repository interfaces, for unit and e2e
// tests. They behave like the Prisma ones (ordering, idempotency) without a
// database.

const newestFirst = (a: Circle, b: Circle) => b.createdAt.getTime() - a.createdAt.getTime();
const oldestLedgerFirst = (a: Circle, b: Circle) => a.createdLedger - b.createdLedger;

export class InMemoryCircleRepository extends CircleRepository {
  readonly rows = new Map<string, Circle>();

  findByAddress(address: string) {
    return Promise.resolve(this.rows.get(address) ?? null);
  }

  list({ limit, offset, includeInviteOnly = false }: ListCirclesParams) {
    return Promise.resolve(
      [...this.rows.values()]
        .filter((c) => includeInviteOnly || !c.inviteOnly)
        .sort(newestFirst)
        .slice(offset, offset + limit),
    );
  }

  listAddresses() {
    return Promise.resolve([...this.rows.values()].sort(oldestLedgerFirst).map((c) => c.address));
  }

  listUnfinished() {
    return Promise.resolve(
      [...this.rows.values()].filter((c) => c.status !== 'completed').sort(oldestLedgerFirst),
    );
  }

  listByInitiator(walletAddress: string) {
    return Promise.resolve(
      [...this.rows.values()].filter((c) => c.initiatorAddress === walletAddress).sort(newestFirst),
    );
  }

  listByAddresses(addresses: string[]) {
    return Promise.resolve([...this.rows.values()].filter((c) => addresses.includes(c.address)));
  }

  upsert(circle: Circle) {
    this.rows.set(circle.address, { ...circle });
    return Promise.resolve();
  }
}

export class InMemoryMemberRepository extends MemberRepository {
  readonly rows: Member[] = [];

  listByCircle(circleAddress: string) {
    return Promise.resolve(
      this.rows
        .filter((m) => m.circleAddress === circleAddress)
        .sort((a, b) => a.position - b.position),
    );
  }

  listByWallet(walletAddress: string) {
    return Promise.resolve(this.rows.filter((m) => m.walletAddress === walletAddress));
  }

  async upsert(member: Member) {
    await this.remove(member.circleAddress, member.walletAddress);
    this.rows.push({ ...member });
  }

  remove(circleAddress: string, walletAddress: string) {
    const index = this.rows.findIndex(
      (m) => m.circleAddress === circleAddress && m.walletAddress === walletAddress,
    );
    if (index >= 0) this.rows.splice(index, 1);
    return Promise.resolve();
  }
}

export class InMemoryCycleRepository extends CycleRepository {
  readonly rows: Cycle[] = [];

  listByCircle(circleAddress: string) {
    return Promise.resolve(
      this.rows
        .filter((c) => c.circleAddress === circleAddress)
        .sort((a, b) => a.number - b.number),
    );
  }

  find(circleAddress: string, number: number) {
    const row = this.rows.find((c) => c.circleAddress === circleAddress && c.number === number);
    return Promise.resolve(row ? { ...row } : null);
  }

  upsert(cycle: Cycle) {
    const index = this.rows.findIndex(
      (c) => c.circleAddress === cycle.circleAddress && c.number === cycle.number,
    );
    if (index >= 0) this.rows.splice(index, 1);
    this.rows.push({ ...cycle });
    return Promise.resolve();
  }
}

export class InMemoryContributionRepository extends ContributionRepository {
  readonly rows: Contribution[] = [];

  listByCycle(circleAddress: string, cycleNumber: number) {
    return Promise.resolve(
      this.rows.filter((c) => c.circleAddress === circleAddress && c.cycleNumber === cycleNumber),
    );
  }

  listByWallet(walletAddress: string) {
    return Promise.resolve(this.rows.filter((c) => c.walletAddress === walletAddress));
  }

  record(contribution: Contribution) {
    const exists = this.rows.some(
      (c) =>
        c.circleAddress === contribution.circleAddress &&
        c.cycleNumber === contribution.cycleNumber &&
        c.walletAddress === contribution.walletAddress,
    );
    if (!exists) this.rows.push({ ...contribution });
    return Promise.resolve();
  }
}

export class InMemoryChainEventRepository extends ChainEventRepository {
  readonly rows: ChainEvent[] = [];

  listByCircle(circleAddress: string, limit: number) {
    return this.listByCircles([circleAddress], limit);
  }

  listByCircles(circleAddresses: string[], limit: number, beforeLedger?: number) {
    return Promise.resolve(
      this.rows
        .filter((e) => e.circleAddress !== null && circleAddresses.includes(e.circleAddress))
        .filter((e) => beforeLedger === undefined || e.ledger < beforeLedger)
        .sort((a, b) => b.ledger - a.ledger || b.eventIndex - a.eventIndex)
        .slice(0, limit),
    );
  }

  record(event: ChainEvent) {
    const exists = this.rows.some(
      (e) =>
        e.contractAddress === event.contractAddress &&
        e.ledger === event.ledger &&
        e.txHash === event.txHash &&
        e.eventIndex === event.eventIndex,
    );
    if (!exists) this.rows.push({ ...event });
    return Promise.resolve(!exists);
  }
}

export class InMemoryUserRepository extends UserRepository {
  readonly rows = new Map<string, User>();

  findByWallet(walletAddress: string) {
    return Promise.resolve(this.rows.get(walletAddress) ?? null);
  }

  upsert(profile: UserProfile) {
    const now = new Date();
    const existing = this.rows.get(profile.walletAddress);
    const user: User = {
      walletAddress: profile.walletAddress,
      displayName:
        profile.displayName !== undefined ? profile.displayName : (existing?.displayName ?? null),
      avatarPath:
        profile.avatarPath !== undefined ? profile.avatarPath : (existing?.avatarPath ?? null),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.rows.set(user.walletAddress, user);
    return Promise.resolve(user);
  }
}

export class InMemoryIndexerCursorRepository extends IndexerCursorRepository {
  readonly rows = new Map<string, IndexerCursor>();

  get(stream: string) {
    return Promise.resolve(this.rows.get(stream) ?? null);
  }

  save(cursor: IndexerCursor) {
    this.rows.set(cursor.stream, { ...cursor });
    return Promise.resolve();
  }
}

export class InMemoryAuthChallengeRepository extends AuthChallengeRepository {
  readonly rows = new Map<string, AuthChallenge & { usedAt: Date | null }>();

  create(challenge: AuthChallenge) {
    this.rows.set(challenge.nonce, { ...challenge, usedAt: null });
    return Promise.resolve();
  }

  consume(nonce: string, walletAddress: string, now: Date) {
    const row = this.rows.get(nonce);
    if (!row || row.walletAddress !== walletAddress || row.usedAt || row.expiresAt <= now) {
      return Promise.resolve(false);
    }
    row.usedAt = now;
    return Promise.resolve(true);
  }

  deleteExpired(now: Date) {
    let count = 0;
    for (const [nonce, row] of this.rows) {
      if (row.expiresAt < now) {
        this.rows.delete(nonce);
        count++;
      }
    }
    return Promise.resolve(count);
  }
}

export class InMemoryInviteRepository extends InviteRepository {
  readonly rows: CircleInvite[] = [];

  listActive(circleAddress: string) {
    return Promise.resolve(
      this.rows
        .filter((i) => i.circleAddress === circleAddress && i.revokedAt === null)
        .sort((a, b) => a.invitedAt.getTime() - b.invitedAt.getTime()),
    );
  }

  invite(circleAddress: string, walletAddress: string, at: Date) {
    const row = this.find(circleAddress, walletAddress);
    if (row) {
      row.invitedAt = at;
      row.revokedAt = null;
    } else {
      this.rows.push({ circleAddress, walletAddress, invitedAt: at, revokedAt: null });
    }
    return Promise.resolve();
  }

  revoke(circleAddress: string, walletAddress: string, at: Date) {
    const row = this.find(circleAddress, walletAddress);
    if (row && row.revokedAt === null) row.revokedAt = at;
    return Promise.resolve();
  }

  private find(circleAddress: string, walletAddress: string) {
    return this.rows.find(
      (i) => i.circleAddress === circleAddress && i.walletAddress === walletAddress,
    );
  }
}

/** Runs work directly. Tests that need rollback should not rely on this fake. */
export class InMemoryTransactor extends Transactor {
  runs = 0;

  run<T>(work: () => Promise<T>) {
    this.runs++;
    return work();
  }
}

/** A database whose health a test can switch: `up = false` makes ping fail. */
export class FakeDatabaseHealth extends DatabaseHealth {
  up = true;

  ping() {
    return this.up ? Promise.resolve() : Promise.reject(new Error('connection refused'));
  }
}

/** One of each fake, plus Nest providers that bind them to the interfaces. */
export function inMemoryRepositories() {
  const repos = {
    circles: new InMemoryCircleRepository(),
    members: new InMemoryMemberRepository(),
    cycles: new InMemoryCycleRepository(),
    contributions: new InMemoryContributionRepository(),
    events: new InMemoryChainEventRepository(),
    users: new InMemoryUserRepository(),
    cursors: new InMemoryIndexerCursorRepository(),
    challenges: new InMemoryAuthChallengeRepository(),
    invites: new InMemoryInviteRepository(),
    transactor: new InMemoryTransactor(),
    database: new FakeDatabaseHealth(),
  };
  const providers = [
    { provide: CircleRepository, useValue: repos.circles },
    { provide: MemberRepository, useValue: repos.members },
    { provide: CycleRepository, useValue: repos.cycles },
    { provide: ContributionRepository, useValue: repos.contributions },
    { provide: ChainEventRepository, useValue: repos.events },
    { provide: UserRepository, useValue: repos.users },
    { provide: IndexerCursorRepository, useValue: repos.cursors },
    { provide: AuthChallengeRepository, useValue: repos.challenges },
    { provide: InviteRepository, useValue: repos.invites },
    { provide: Transactor, useValue: repos.transactor },
    { provide: DatabaseHealth, useValue: repos.database },
  ];
  return { ...repos, providers };
}
