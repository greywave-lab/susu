#![cfg(test)]

use super::*;
use soroban_sdk::testutils::{Address as _, Ledger};
use soroban_sdk::token::{StellarAssetClient, TokenClient};

const CONTRIBUTION: i128 = 100;
const CYCLE_LEN: u64 = 86_400; // 1 day
const MAX_MEMBERS: u32 = 3;

struct TestCtx<'a> {
    env: Env,
    contract_id: Address,
    token: TokenClient<'a>,
    token_admin: StellarAssetClient<'a>,
    members: Vec<Address>,
}

fn setup(env: &Env) -> TestCtx<'_> {
    env.mock_all_auths();

    let token_admin_addr = Address::generate(env);
    let token_contract = env.register_stellar_asset_contract_v2(token_admin_addr.clone());
    let token_address = token_contract.address();
    let token = TokenClient::new(env, &token_address);
    let token_admin = StellarAssetClient::new(env, &token_address);

    let contract_id = env.register(SusuContractImpl, ());

    let mut members = Vec::new(env);
    for _ in 0..MAX_MEMBERS {
        let member = Address::generate(env);
        token_admin.mint(&member, &(CONTRIBUTION * MAX_MEMBERS as i128 * 5));
        members.push_back(member);
    }

    TestCtx {
        env: env.clone(),
        contract_id,
        token,
        token_admin,
        members,
    }
}

fn create_group(ctx: &TestCtx) -> u64 {
    let client = SusuContractImplClient::new(&ctx.env, &ctx.contract_id);
    client.create_group(
        &ctx.members.get(0).unwrap(),
        &CONTRIBUTION,
        &ctx.token.address,
        &CYCLE_LEN,
        &MAX_MEMBERS,
    )
}

fn join_all(ctx: &TestCtx, group_id: u64) {
    let client = SusuContractImplClient::new(&ctx.env, &ctx.contract_id);
    for member in ctx.members.iter() {
        client.join_group(&member, &group_id);
    }
}

#[test]
fn test_create_and_join_activates_group() {
    let env = Env::default();
    let ctx = setup(&env);
    let client = SusuContractImplClient::new(&ctx.env, &ctx.contract_id);

    let group_id = create_group(&ctx);
    let group = client.get_group(&group_id);
    assert_eq!(group.status, GroupStatus::Forming);
    assert_eq!(group.members.len(), 0);

    join_all(&ctx, group_id);

    let group = client.get_group(&group_id);
    assert_eq!(group.status, GroupStatus::Active);
    assert_eq!(group.current_cycle, 1);
    assert_eq!(group.members.len(), MAX_MEMBERS);
    assert_eq!(group.payout_order, ctx.members);

    for member in ctx.members.iter() {
        let membership = client.get_membership(&group_id, &member);
        assert_eq!(membership.stake_locked, CONTRIBUTION);
        assert!(!membership.has_been_paid);
    }
}

#[test]
fn test_full_rotation_sign_up_order_payout() {
    let env = Env::default();
    let ctx = setup(&env);
    let client = SusuContractImplClient::new(&ctx.env, &ctx.contract_id);

    let group_id = create_group(&ctx);
    join_all(&ctx, group_id);

    for cycle in 1..=MAX_MEMBERS {
        for member in ctx.members.iter() {
            client.contribute(&member, &group_id);
        }

        let recipient = ctx.members.get(cycle - 1).unwrap();
        let balance_before = ctx.token.balance(&recipient);

        client.advance_cycle(&group_id);

        let balance_after = ctx.token.balance(&recipient);
        assert!(
            balance_after > balance_before,
            "recipient for cycle {} should receive a payout",
            cycle
        );

        let membership = client.get_membership(&group_id, &recipient);
        assert!(membership.has_been_paid);

        // Position-based re-lock: the earlier a member is paid, the more
        // owed contributions remain, so the required re-locked stake is
        // larger.
        let remaining_after = (MAX_MEMBERS - cycle) as i128;
        assert_eq!(membership.stake_locked, remaining_after * CONTRIBUTION);
    }

    let group = client.get_group(&group_id);
    assert_eq!(group.status, GroupStatus::Completed);
}

#[test]
fn test_default_slashes_stake_and_cycle_still_advances() {
    let env = Env::default();
    let ctx = setup(&env);
    let client = SusuContractImplClient::new(&ctx.env, &ctx.contract_id);

    let group_id = create_group(&ctx);
    join_all(&ctx, group_id);

    let defaulter = ctx.members.get(MAX_MEMBERS - 1).unwrap();

    // Everyone except the defaulter contributes this cycle.
    for member in ctx.members.iter() {
        if member != defaulter {
            client.contribute(&member, &group_id);
        }
    }

    // Move time past the cycle deadline so advance_cycle is allowed even
    // though not everyone has contributed.
    env.ledger().with_mut(|li| {
        li.timestamp += CYCLE_LEN + 1;
    });

    client.advance_cycle(&group_id);

    let defaulter_membership = client.get_membership(&group_id, &defaulter);
    assert_eq!(defaulter_membership.stake_locked, 0);
    assert_eq!(defaulter_membership.penalty_count, 1);

    let group = client.get_group(&group_id);
    assert_eq!(group.current_cycle, 2);
}

#[test]
fn test_cannot_advance_before_deadline_if_incomplete() {
    let env = Env::default();
    let ctx = setup(&env);
    let client = SusuContractImplClient::new(&ctx.env, &ctx.contract_id);

    let group_id = create_group(&ctx);
    join_all(&ctx, group_id);

    // Nobody has contributed yet and the deadline hasn't passed.
    let result = client.try_advance_cycle(&group_id);
    assert!(result.is_err());
}

#[test]
fn test_leave_group_before_active_refunds_stake() {
    let env = Env::default();
    let ctx = setup(&env);
    let client = SusuContractImplClient::new(&ctx.env, &ctx.contract_id);

    // Only two of three members join, so the group stays in Forming.
    let group_id = create_group(&ctx);
    client.join_group(&ctx.members.get(0).unwrap(), &group_id);
    client.join_group(&ctx.members.get(1).unwrap(), &group_id);

    let leaver = ctx.members.get(1).unwrap();
    let balance_before = ctx.token.balance(&leaver);

    client.leave_group(&leaver, &group_id);

    let balance_after = ctx.token.balance(&leaver);
    assert_eq!(balance_after - balance_before, CONTRIBUTION);

    let group = client.get_group(&group_id);
    assert_eq!(group.members.len(), 1);
    assert_eq!(group.status, GroupStatus::Forming);
}

#[test]
fn test_cannot_join_full_group() {
    let env = Env::default();
    let ctx = setup(&env);
    let client = SusuContractImplClient::new(&ctx.env, &ctx.contract_id);

    let group_id = create_group(&ctx);
    join_all(&ctx, group_id);

    let extra = Address::generate(&env);
    ctx.token_admin.mint(&extra, &(CONTRIBUTION * 10));

    let result = client.try_join_group(&extra, &group_id);
    assert!(result.is_err());
}

#[test]
fn test_cannot_contribute_twice_in_same_cycle() {
    let env = Env::default();
    let ctx = setup(&env);
    let client = SusuContractImplClient::new(&ctx.env, &ctx.contract_id);

    let group_id = create_group(&ctx);
    join_all(&ctx, group_id);

    let member = ctx.members.get(0).unwrap();
    client.contribute(&member, &group_id);

    let result = client.try_contribute(&member, &group_id);
    assert!(result.is_err());
}
