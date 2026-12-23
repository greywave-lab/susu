import { Injectable, Logger } from '@nestjs/common';
import type { Circle } from '../domain/circle.js';
import { CircleRepository } from '../repositories/circle.repository.js';
import { ContributionRepository } from '../repositories/contribution.repository.js';
import { CycleRepository } from '../repositories/cycle.repository.js';
import { InviteRepository } from '../repositories/invite.repository.js';
import { MemberRepository } from '../repositories/member.repository.js';
import type { ChainEventRecord } from './chain-source.js';

type Fields = Record<string, unknown>;

const fields = (data: unknown): Fields =>
  data !== null && typeof data === 'object' ? (data as Fields) : {};
const str = (value: unknown) => String(value);
const num = (value: unknown) => Number(value);
const fromUnix = (seconds: unknown) => new Date(Number(seconds) * 1000);
/** Subtracts decimal-string token amounts without losing precision. */
const minus = (a: string, b: unknown) => (BigInt(a) - BigInt(str(b))).toString();

/**
 * Applies contract events to the read model (circles, members, cycles,
 * contributions, invites). The event shapes are the ones listed in the
 * contracts' events.rs files. The indexer calls `apply` once per event, only
 * when the event was newly recorded, inside the same transaction.
 */
@Injectable()
export class EventProjector {
  private readonly logger = new Logger(EventProjector.name);

  constructor(
    private readonly circles: CircleRepository,
    private readonly members: MemberRepository,
    private readonly cycles: CycleRepository,
    private readonly contributions: ContributionRepository,
    private readonly invites: InviteRepository,
  ) {}

  /** The circle an event is about: the group itself, or the new group for group_created. */
  static circleAddressOf(event: ChainEventRecord): string {
    return event.name === 'group_created' ? str(event.topics[1]) : event.contractAddress;
  }

  /**
   * group_created (factory): creates the circle row if it doesn't exist yet,
   * from the config in the event. Safe to call again for the same event.
   */
  async registerCircle(event: ChainEventRecord): Promise<boolean> {
    const [initiator, group] = event.topics.map(str);
    if (await this.circles.findByAddress(group)) return false;
    const config = fields(fields(event.data).config);
    const firstDue = config.first_due;
    await this.circles.upsert({
      address: group,
      factoryAddress: event.contractAddress,
      initiatorAddress: initiator,
      tokenAddress: str(config.token),
      contributionAmount: str(config.contribution_amount),
      cycleDuration: num(config.cycle_duration),
      maxMembers: num(config.max_members),
      status: 'forming',
      currentCycle: 0,
      memberCount: 0,
      startedAt: null,
      completedAt: null,
      createdLedger: event.ledger,
      createdAt: event.ledgerClosedAt,
      firstDue: firstDue === null || firstDue === undefined ? null : fromUnix(firstDue),
      inviteOnly: Boolean(config.invite_only),
    });
    return true;
  }

  async apply(event: ChainEventRecord): Promise<void> {
    const circleAddress = event.contractAddress;
    const data = fields(event.data);
    const topic = event.topics.map(str);

    switch (event.name) {
      case 'group_created':
        return; // handled by registerCircle, before the event is recorded

      case 'member_joined': {
        const position = num(data.position);
        await this.members.upsert({
          circleAddress,
          walletAddress: topic[0],
          position,
          stake: str(data.stake),
          paidOut: false,
          missedCount: 0,
          joinedAt: event.ledgerClosedAt,
        });
        return this.updateCircle(circleAddress, { memberCount: position + 1 });
      }

      case 'member_left': {
        const all = await this.members.listByCircle(circleAddress);
        const leaver = all.find((m) => m.walletAddress === topic[0]);
        if (!leaver) return;
        await this.members.remove(circleAddress, leaver.walletAddress);
        // The contract moves everyone after the leaver up one place.
        for (const later of all.filter((m) => m.position > leaver.position)) {
          await this.members.upsert({ ...later, position: later.position - 1 });
        }
        return this.updateCircle(circleAddress, { memberCount: all.length - 1 });
      }

      case 'group_started':
        return this.updateCircle(circleAddress, {
          status: 'active',
          memberCount: num(data.member_count),
          startedAt: fromUnix(data.started_at),
        });

      case 'cycle_started': {
        const number = num(topic[0]);
        await this.cycles.upsert({
          circleAddress,
          number,
          recipientAddress: str(data.recipient),
          deadline: fromUnix(data.deadline),
          contributions: 0,
          settled: false,
          payout: '0',
          settledAt: null,
        });
        return this.updateCircle(circleAddress, { currentCycle: number });
      }

      case 'contribution_made': {
        const cycleNumber = num(data.cycle);
        await this.contributions.record({
          circleAddress,
          cycleNumber,
          walletAddress: topic[0],
          amount: str(data.amount),
          txHash: event.txHash,
          ledger: event.ledger,
          createdAt: event.ledgerClosedAt,
        });
        const cycle = await this.cycles.find(circleAddress, cycleNumber);
        if (!cycle) return this.missing('cycle', event);
        const paid = await this.contributions.listByCycle(circleAddress, cycleNumber);
        return this.cycles.upsert({ ...cycle, contributions: paid.length });
      }

      case 'stake_slashed': {
        const member = await this.findMember(circleAddress, topic[0]);
        if (!member) return this.missing('member', event);
        return this.members.upsert({
          ...member,
          stake: minus(member.stake, data.amount),
          missedCount: member.missedCount + 1,
        });
      }

      case 'payout_released': {
        const cycle = await this.cycles.find(circleAddress, num(data.cycle));
        if (cycle) {
          await this.cycles.upsert({
            ...cycle,
            settled: true,
            payout: str(data.amount),
            settledAt: event.ledgerClosedAt,
          });
        } else {
          this.missing('cycle', event);
        }
        const recipient = await this.findMember(circleAddress, topic[0]);
        if (recipient) await this.members.upsert({ ...recipient, paidOut: true });
        return;
      }

      case 'group_completed': {
        // Completion refunds every remaining stake.
        for (const member of await this.members.listByCircle(circleAddress)) {
          await this.members.upsert({ ...member, stake: '0' });
        }
        return this.updateCircle(circleAddress, {
          status: 'completed',
          completedAt: fromUnix(data.completed_at),
        });
      }

      case 'member_invited':
        return this.invites.invite(circleAddress, topic[0], event.ledgerClosedAt);

      case 'invite_revoked':
        return this.invites.revoke(circleAddress, topic[0], event.ledgerClosedAt);

      default:
        // Factory admin events (pause_changed, admin_proposed, ...) only go
        // to the event log.
        return;
    }
  }

  private async findMember(circleAddress: string, walletAddress: string) {
    const all = await this.members.listByCircle(circleAddress);
    return all.find((m) => m.walletAddress === walletAddress) ?? null;
  }

  private async updateCircle(address: string, changes: Partial<Circle>) {
    const circle = await this.circles.findByAddress(address);
    if (!circle) {
      this.logger.warn(`Event for unknown circle ${address}; the reconciler will repair it`);
      return;
    }
    await this.circles.upsert({ ...circle, ...changes });
  }

  private missing(what: string, event: ChainEventRecord) {
    this.logger.warn(
      `${event.name} at ledger ${event.ledger} refers to a ${what} not in the database ` +
        `(circle ${event.contractAddress}); the reconciler will repair it`,
    );
  }
}
