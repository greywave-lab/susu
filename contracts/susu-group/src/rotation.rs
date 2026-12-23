//! Running the rotation: contributions, settling cycles, slashing and completion.
//!
//! A circle runs one cycle per member it had when it started, so a circle
//! started early with fewer than `max_members` members has fewer cycles.

use crate::{
    access,
    errors::GroupError,
    events::{
        ContributionMade, CycleStarted, GroupCompleted, GroupStarted, PayoutReleased, StakeSlashed,
    },
    storage, token,
    types::{CycleState, GroupStatus},
};
use soroban_sdk::{panic_with_error, Address, Env};

/// Starts the circle and its first cycle. Cycle 1 is due on the circle's
/// first due date if that is still ahead, otherwise one cycle from now.
pub fn begin(env: &Env) {
    let mut state = storage::state(env);
    state.status = GroupStatus::Active;
    state.current_cycle = 1;
    state.started_at = env.ledger().timestamp();
    storage::set_state(env, &state);

    GroupStarted {
        member_count: state.member_count,
        started_at: state.started_at,
    }
    .publish(env);

    let now = env.ledger().timestamp();
    let first_deadline = match storage::config(env).first_due {
        Some(due) if due > now => due,
        _ => now + storage::config(env).cycle_duration,
    };
    open_cycle(env, 1, first_deadline);
}

/// `contribute`: a member pays the current cycle.
pub fn contribute(env: &Env, member: &Address) {
    access::require_member(env, member);
    let state = require_active(env);
    let number = state.current_cycle;

    if storage::has_contributed(env, number, member) {
        panic_with_error!(env, GroupError::AlreadyContributed);
    }

    let config = storage::config(env);
    token::pull(env, &config.token, member, config.contribution_amount);
    storage::set_contributed(env, number, member);

    let mut cycle = storage::cycle(env, number).unwrap();
    cycle.contributions += 1;
    storage::set_cycle(env, &cycle);

    ContributionMade {
        member: member.clone(),
        cycle: number,
        amount: config.contribution_amount,
    }
    .publish(env);
}

/// `advance`: settles the current cycle and moves the circle on.
pub fn advance(env: &Env) {
    let mut state = require_active(env);
    let number = state.current_cycle;
    let mut cycle = storage::cycle(env, number).unwrap();

    let everyone_paid = cycle.contributions == state.member_count;
    let deadline_passed = env.ledger().timestamp() >= cycle.deadline;
    if !everyone_paid && !deadline_passed {
        panic_with_error!(env, GroupError::CycleNotReady);
    }

    let config = storage::config(env);
    let covered = slash_missed_payments(env, number, config.contribution_amount);
    let pot = i128::from(cycle.contributions) * config.contribution_amount + covered;

    token::push(env, &config.token, &cycle.recipient, pot);
    let mut recipient = storage::member(env, &cycle.recipient).unwrap();
    recipient.paid_out = true;
    storage::set_member(env, &cycle.recipient, &recipient);

    cycle.settled = true;
    cycle.payout = pot;
    storage::set_cycle(env, &cycle);

    PayoutReleased {
        recipient: cycle.recipient.clone(),
        cycle: number,
        amount: pot,
    }
    .publish(env);

    if number == state.member_count {
        complete(env, &config.token);
    } else {
        state.current_cycle = number + 1;
        storage::set_state(env, &state);
        let deadline = env.ledger().timestamp() + config.cycle_duration;
        open_cycle(env, number + 1, deadline);
    }
}

/// Uses each non-payer's stake to cover their missing contribution, as far as
/// it goes. Records the miss even when there is no stake left (and emits
/// `stake_slashed` with amount 0), so every miss is visible. Returns the total
/// covered.
fn slash_missed_payments(env: &Env, number: u32, amount: i128) -> i128 {
    let mut covered = 0;
    for member in storage::members(env).iter() {
        if storage::has_contributed(env, number, &member) {
            continue;
        }
        let mut state = storage::member(env, &member).unwrap();
        let slashed = state.stake.min(amount);
        state.stake -= slashed;
        state.missed_count += 1;
        storage::set_member(env, &member, &state);
        covered += slashed;

        StakeSlashed {
            member: member.clone(),
            cycle: number,
            amount: slashed,
        }
        .publish(env);
    }
    covered
}

/// Refunds every remaining stake and marks the circle completed.
fn complete(env: &Env, token_address: &Address) {
    for member in storage::members(env).iter() {
        let mut state = storage::member(env, &member).unwrap();
        token::push(env, token_address, &member, state.stake);
        state.stake = 0;
        storage::set_member(env, &member, &state);
    }

    let mut state = storage::state(env);
    state.status = GroupStatus::Completed;
    storage::set_state(env, &state);

    GroupCompleted {
        completed_at: env.ledger().timestamp(),
    }
    .publish(env);
}

/// Opens cycle `number`, due at `deadline`, paying the member at position
/// `number - 1`.
fn open_cycle(env: &Env, number: u32, deadline: u64) {
    let recipient = storage::members(env).get_unchecked(number - 1);
    storage::set_cycle(
        env,
        &CycleState {
            number,
            recipient: recipient.clone(),
            deadline,
            contributions: 0,
            settled: false,
            payout: 0,
        },
    );

    CycleStarted {
        cycle: number,
        recipient,
        deadline,
    }
    .publish(env);
}

fn require_active(env: &Env) -> crate::types::GroupState {
    let state = storage::state(env);
    if state.status != GroupStatus::Active {
        panic_with_error!(env, GroupError::NotActive);
    }
    state
}
