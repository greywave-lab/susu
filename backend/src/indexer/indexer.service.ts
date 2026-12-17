import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import type { SupabaseClient } from '@supabase/supabase-js';
import { rpc, scValToNative } from '@stellar/stellar-sdk';
import { SUPABASE_CLIENT } from '../supabase/supabase.module.js';

// Soroban events are limited to a ~7-day retention window on most RPC
// providers, so this only works for a live-indexing demo, not historical
// backfill beyond that window.
const MAX_EVENTS_PER_POLL = 1000;

@Injectable()
export class IndexerService {
  private readonly logger = new Logger(IndexerService.name);
  private readonly server: rpc.Server;
  private readonly contractId: string;
  private running = false;

  constructor(
    private readonly config: ConfigService,
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {
    this.server = new rpc.Server(this.config.getOrThrow<string>('SOROBAN_RPC_URL'));
    this.contractId = this.config.getOrThrow<string>('CONTRACT_ID');
  }

  @Cron('*/10 * * * * *')
  async poll(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.pollOnce();
    } catch (err) {
      this.logger.error('Indexer poll failed', err instanceof Error ? err.stack : err);
    } finally {
      this.running = false;
    }
  }

  private async pollOnce(): Promise<void> {
    const { data: state, error: stateError } = await this.supabase
      .from('indexer_state')
      .select('last_ledger')
      .eq('id', 1)
      .single();
    if (stateError) throw stateError;

    const latestLedger = await this.server.getLatestLedger();
    const startLedger = Math.max(state.last_ledger + 1, latestLedger.sequence - 17280); // RPC rejects a startLedger too far behind the retention window.
    if (startLedger > latestLedger.sequence) return;

    const response = await this.server.getEvents({
      startLedger,
      filters: [{ type: 'contract', contractIds: [this.contractId] }],
      limit: MAX_EVENTS_PER_POLL,
    });

    for (const event of response.events) {
      await this.handleEvent(event);
    }

    const processedThrough = response.events.length > 0
      ? response.events[response.events.length - 1].ledger
      : latestLedger.sequence;

    await this.supabase
      .from('indexer_state')
      .update({ last_ledger: processedThrough, updated_at: new Date().toISOString() })
      .eq('id', 1);
  }

  private async handleEvent(event: rpc.Api.EventResponse): Promise<void> {
    const topics = event.topic.map((t) => scValToNative(t) as string);
    const [, action] = topics;
    const data = scValToNative(event.value);

    switch (action) {
      case 'created':
        await this.onGroupCreated(event, data);
        break;
      case 'joined':
        await this.onMemberJoined(event, data);
        break;
      case 'contrib':
        await this.onContribution(event, data);
        break;
      case 'payout':
        await this.onPayout(event, data);
        break;
      case 'penalty':
        await this.onPenalty(event, data);
        break;
      case 'left':
        await this.onMemberLeft(event, data);
        break;
      default:
        this.logger.warn(`Unknown event action: ${String(action)}`);
    }
  }

  private async onGroupCreated(event: rpc.Api.EventResponse, data: unknown): Promise<void> {
    const [groupId, creator, contributionAmount, contributionAsset, cycleLengthSecs, maxMembers] =
      data as [bigint, string, bigint, string, bigint, number];

    await this.supabase.from('groups').upsert(
      {
        contract_group_id: Number(groupId),
        creator,
        contribution_amount: contributionAmount.toString(),
        contribution_asset: contributionAsset,
        cycle_length_secs: Number(cycleLengthSecs),
        max_members: maxMembers,
        status: 'forming',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'contract_group_id' },
    );

    await this.logActivity(event, Number(groupId), 'group_created', undefined, 'Group created');
  }

  private async onMemberJoined(event: rpc.Api.EventResponse, data: unknown): Promise<void> {
    const [groupId, member, stakeLocked, payoutPosition] = data as [
      bigint,
      string,
      bigint,
      number,
    ];

    await this.supabase.from('members').upsert(
      {
        contract_group_id: Number(groupId),
        wallet_address: member,
        stake_locked: stakeLocked.toString(),
        payout_position: payoutPosition,
      },
      { onConflict: 'contract_group_id,wallet_address' },
    );

    const { count } = await this.supabase
      .from('members')
      .select('*', { count: 'exact', head: true })
      .eq('contract_group_id', Number(groupId));

    const { data: group } = await this.supabase
      .from('groups')
      .select('max_members')
      .eq('contract_group_id', Number(groupId))
      .single();

    if (group && count !== null && count >= group.max_members) {
      await this.supabase
        .from('groups')
        .update({ status: 'active', current_cycle: 1, updated_at: new Date().toISOString() })
        .eq('contract_group_id', Number(groupId));
    }

    await this.logActivity(event, Number(groupId), 'member_joined', member, 'Member joined the group');
  }

  private async onContribution(event: rpc.Api.EventResponse, data: unknown): Promise<void> {
    const [groupId, member, cycleNumber] = data as [bigint, string, number];

    await this.supabase.from('contributions').upsert(
      {
        contract_group_id: Number(groupId),
        cycle_number: cycleNumber,
        wallet_address: member,
        tx_hash: event.txHash,
      },
      { onConflict: 'contract_group_id,cycle_number,wallet_address' },
    );

    await this.logActivity(
      event,
      Number(groupId),
      'contribution',
      member,
      `Contribution received for cycle ${cycleNumber}`,
    );
  }

  private async onPayout(event: rpc.Api.EventResponse, data: unknown): Promise<void> {
    const [groupId, cycleNumber, recipient, payoutAmount] = data as [
      bigint,
      number,
      string,
      bigint,
    ];

    await this.supabase
      .from('cycles')
      .upsert(
        {
          contract_group_id: Number(groupId),
          cycle_number: cycleNumber,
          recipient,
          deadline: new Date().toISOString(),
          payout_released: true,
          payout_amount: payoutAmount.toString(),
          released_at: new Date().toISOString(),
        },
        { onConflict: 'contract_group_id,cycle_number' },
      );

    await this.supabase
      .from('members')
      .update({ has_been_paid: true })
      .eq('contract_group_id', Number(groupId))
      .eq('wallet_address', recipient);

    await this.supabase
      .from('groups')
      .update({ current_cycle: cycleNumber + 1, updated_at: new Date().toISOString() })
      .eq('contract_group_id', Number(groupId));

    await this.logActivity(
      event,
      Number(groupId),
      'payout',
      recipient,
      `Payout released for cycle ${cycleNumber}`,
    );
  }

  private async onPenalty(event: rpc.Api.EventResponse, data: unknown): Promise<void> {
    const [groupId, member, cycleNumber] = data as [bigint, string, number];

    // Safe without a race: pollOnce() runs to completion before the next
    // poll starts (guarded by `this.running`), so there's never a
    // concurrent writer for this row.
    const { data: membership } = await this.supabase
      .from('members')
      .select('penalty_count')
      .eq('contract_group_id', Number(groupId))
      .eq('wallet_address', member)
      .single();

    await this.supabase
      .from('members')
      .update({
        stake_locked: '0',
        penalty_count: (membership?.penalty_count ?? 0) + 1,
      })
      .eq('contract_group_id', Number(groupId))
      .eq('wallet_address', member);

    await this.logActivity(
      event,
      Number(groupId),
      'penalty',
      member,
      `Missed contribution for cycle ${cycleNumber} — stake slashed`,
    );
  }

  private async onMemberLeft(event: rpc.Api.EventResponse, data: unknown): Promise<void> {
    const [groupId, member] = data as [bigint, string];

    await this.supabase
      .from('members')
      .delete()
      .eq('contract_group_id', Number(groupId))
      .eq('wallet_address', member);

    await this.logActivity(event, Number(groupId), 'member_left', member, 'Member left the group');
  }

  private async logActivity(
    event: rpc.Api.EventResponse,
    contractGroupId: number,
    eventType: string,
    walletAddress: string | undefined,
    message: string,
  ): Promise<void> {
    await this.supabase.from('activity_feed').insert({
      contract_group_id: contractGroupId,
      event_type: eventType,
      wallet_address: walletAddress ?? null,
      message,
      tx_hash: event.txHash,
      ledger: event.ledger,
    });
  }
}
