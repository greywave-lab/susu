import { Injectable, Logger } from '@nestjs/common';
import type { Circle } from '../domain/circle.js';
import type { Member } from '../domain/member.js';
import { LiveEventBus } from '../live/live-event-bus.js';
import { CircleRepository } from '../repositories/circle.repository.js';
import { CycleRepository } from '../repositories/cycle.repository.js';
import { InviteRepository } from '../repositories/invite.repository.js';
import { MemberRepository } from '../repositories/member.repository.js';
import { Transactor } from '../repositories/transactor.js';
import { ChainSource, type GroupSnapshot } from './chain-source.js';

const fromUnix = (seconds: number) => new Date(seconds * 1000);
const sameTime = (a: Date | null, b: Date | null) =>
  (a?.getTime() ?? null) === (b?.getTime() ?? null);

/** What a reconcile pass found and fixed. */
export interface ReconcileReport {
  checked: number;
  repaired: number;
  failed: number;
}

/**
 * The check job: re-reads every unfinished circle from its contract and
 * repairs the database where it drifted (missed events, an RPC gap after the
 * service slept, a bug). The chain always wins. Each repaired circle is
 * announced on the live event bus (`circle_updated`) once committed.
 */
@Injectable()
export class ReconcilerService {
  private readonly logger = new Logger(ReconcilerService.name);
  private running = false;

  constructor(
    private readonly chain: ChainSource,
    private readonly circles: CircleRepository,
    private readonly members: MemberRepository,
    private readonly cycles: CycleRepository,
    private readonly invites: InviteRepository,
    private readonly transactor: Transactor,
    private readonly live: LiveEventBus,
  ) {}

  async reconcileAll(): Promise<ReconcileReport> {
    const report = { checked: 0, repaired: 0, failed: 0 };
    if (this.running) return report;
    this.running = true;
    try {
      for (const circle of await this.circles.listUnfinished()) {
        report.checked++;
        try {
          const fixes = await this.reconcile(circle);
          if (fixes.length > 0) {
            report.repaired++;
            this.logger.warn(`Repaired circle ${circle.address}: ${fixes.join('; ')}`);
          }
        } catch (error) {
          report.failed++;
          this.logger.error(`Could not check circle ${circle.address}: ${String(error)}`);
        }
      }
      return report;
    } finally {
      this.running = false;
    }
  }

  /** Brings one circle in line with the chain. Returns what was changed. */
  async reconcile(circle: Circle): Promise<string[]> {
    const snapshot = await this.chain.readGroup(circle.address);
    const fixes: string[] = [];
    const activeInvites = await this.invites.listActive(circle.address);
    const stillInvited = await Promise.all(
      activeInvites.map((i) => this.chain.isInvited(circle.address, i.walletAddress)),
    );

    await this.transactor.run(async () => {
      fixes.push(...(await this.reconcileCircle(circle, snapshot)));
      fixes.push(...(await this.reconcileMembers(circle.address, snapshot)));
      fixes.push(...(await this.reconcileCycle(circle.address, snapshot)));
      for (const [i, invite] of activeInvites.entries()) {
        if (!stillInvited[i]) {
          await this.invites.revoke(circle.address, invite.walletAddress, new Date());
          fixes.push(`invite for ${invite.walletAddress} no longer on chain`);
        }
      }
    });
    if (fixes.length > 0)
      this.live.publish({ type: 'circle_updated', circleAddress: circle.address });
    return fixes;
  }

  private async reconcileCircle(circle: Circle, snap: GroupSnapshot) {
    const expected: Circle = {
      ...circle,
      initiatorAddress: snap.initiator,
      tokenAddress: snap.config.token,
      contributionAmount: snap.config.contributionAmount,
      cycleDuration: snap.config.cycleDuration,
      maxMembers: snap.config.maxMembers,
      firstDue: snap.config.firstDue === null ? null : fromUnix(snap.config.firstDue),
      inviteOnly: snap.config.inviteOnly,
      status: snap.state.status,
      currentCycle: snap.state.currentCycle,
      memberCount: snap.state.memberCount,
      startedAt: snap.state.startedAt > 0 ? fromUnix(snap.state.startedAt) : null,
      // The contract doesn't store a completion time; keep what the event gave.
      completedAt: circle.completedAt,
    };
    const fields = (Object.keys(expected) as (keyof Circle)[]).filter((key) => {
      const [a, b] = [circle[key], expected[key]];
      return a instanceof Date || b instanceof Date
        ? !sameTime(a as Date | null, b as Date | null)
        : a !== b;
    });
    if (fields.length === 0) return [];
    await this.circles.upsert(expected);
    return [`circle ${fields.join(', ')}`];
  }

  private async reconcileMembers(circleAddress: string, snap: GroupSnapshot) {
    const fixes: string[] = [];
    const stored = new Map(
      (await this.members.listByCircle(circleAddress)).map((m) => [m.walletAddress, m]),
    );
    for (const onChain of snap.members) {
      const current = stored.get(onChain.walletAddress);
      const expected: Member = {
        circleAddress,
        ...onChain,
        joinedAt: current?.joinedAt ?? new Date(),
      };
      stored.delete(onChain.walletAddress);
      if (
        current &&
        current.position === expected.position &&
        current.stake === expected.stake &&
        current.paidOut === expected.paidOut &&
        current.missedCount === expected.missedCount
      ) {
        continue;
      }
      await this.members.upsert(expected);
      fixes.push(`member ${onChain.walletAddress} ${current ? 'updated' : 'added'}`);
    }
    for (const gone of stored.keys()) {
      await this.members.remove(circleAddress, gone);
      fixes.push(`member ${gone} removed`);
    }
    return fixes;
  }

  private async reconcileCycle(circleAddress: string, snap: GroupSnapshot) {
    const onChain = snap.currentCycle;
    if (!onChain) return [];
    const current = await this.cycles.find(circleAddress, onChain.number);
    const deadline = fromUnix(onChain.deadline);
    if (
      current &&
      current.recipientAddress === onChain.recipient &&
      sameTime(current.deadline, deadline) &&
      current.contributions === onChain.contributions &&
      current.settled === onChain.settled &&
      current.payout === onChain.payout
    ) {
      return [];
    }
    await this.cycles.upsert({
      circleAddress,
      number: onChain.number,
      recipientAddress: onChain.recipient,
      deadline,
      contributions: onChain.contributions,
      settled: onChain.settled,
      payout: onChain.payout,
      settledAt: current?.settledAt ?? (onChain.settled ? new Date() : null),
    });
    return [`cycle ${onChain.number} ${current ? 'updated' : 'added'}`];
  }
}
