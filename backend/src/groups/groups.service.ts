import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../supabase/supabase.module.js';

@Injectable()
export class GroupsService {
  constructor(@Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient) {}

  async listGroups() {
    const { data, error } = await this.supabase
      .from('groups')
      .select('*, members(count)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  }

  async getGroup(contractGroupId: number) {
    const { data: group, error } = await this.supabase
      .from('groups')
      .select('*')
      .eq('contract_group_id', contractGroupId)
      .maybeSingle();
    if (error) throw error;
    if (!group) throw new NotFoundException(`Group ${contractGroupId} not found`);

    const [{ data: members }, { data: cycles }] = await Promise.all([
      this.supabase
        .from('members')
        .select('*')
        .eq('contract_group_id', contractGroupId)
        .order('payout_position', { ascending: true }),
      this.supabase
        .from('cycles')
        .select('*')
        .eq('contract_group_id', contractGroupId)
        .order('cycle_number', { ascending: true }),
    ]);

    return { ...group, members: members ?? [], cycles: cycles ?? [] };
  }

  async getActivity(contractGroupId: number) {
    const { data, error } = await this.supabase
      .from('activity_feed')
      .select('*')
      .eq('contract_group_id', contractGroupId)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) throw error;
    return data;
  }

  async getMemberships(walletAddress: string) {
    const { data, error } = await this.supabase
      .from('members')
      .select('*, groups(*)')
      .eq('wallet_address', walletAddress);
    if (error) throw error;
    return data;
  }
}
