//! Behaviour spec for contributions, settling cycles, slashing and completion.
//! Implemented in `feat/group-contract-core`.

use super::fixtures::{assert_event_named, Setup, AMOUNT, DURATION, STARTING_BALANCE};
use crate::{GroupError, GroupStatus};
use soroban_sdk::{testutils::Address as _, Address, Env};

/// A started 3-member circle: the initiator plus two members, in rotation order.
fn active_circle(env: &Env) -> (Setup<'_>, [Address; 3]) {
    let s = Setup::new(env, 3);
    let joined = s.join_members(2);
    let order = [s.initiator.clone(), joined[0].clone(), joined[1].clone()];
    (s, order)
}

fn everyone_pays(s: &Setup, members: &[Address]) {
    for member in members {
        s.group.contribute(member);
    }
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn contribute_records_the_payment() {
    let env = Env::default();
    let (s, [a, _, _]) = active_circle(&env);
    let before = s.balance(&a);

    s.group.contribute(&a);

    assert_eq!(s.balance(&a), before - AMOUNT);
    assert!(s.group.has_contributed(&1, &a));
    assert_eq!(s.group.cycle(&1).contributions, 1);
    assert!(env.auths().iter().any(|(who, _)| *who == a));
    assert_event_named(&env, "contribution_made");
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn contributing_twice_in_a_cycle_fails() {
    let env = Env::default();
    let (s, [a, _, _]) = active_circle(&env);
    s.group.contribute(&a);

    let err = s.group.try_contribute(&a).unwrap_err().unwrap();
    assert_eq!(err, GroupError::AlreadyContributed.into());
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn non_members_cannot_contribute() {
    let env = Env::default();
    let (s, _) = active_circle(&env);

    let err = s
        .group
        .try_contribute(&Address::generate(&env))
        .unwrap_err()
        .unwrap();
    assert_eq!(err, GroupError::NotMember.into());
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn contributing_before_the_start_fails() {
    let env = Env::default();
    let s = Setup::new(&env, 3);

    let err = s.group.try_contribute(&s.initiator).unwrap_err().unwrap();
    assert_eq!(err, GroupError::NotActive.into());
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn cannot_settle_before_everyone_pays_or_the_deadline() {
    let env = Env::default();
    let (s, [a, b, _]) = active_circle(&env);
    everyone_pays(&s, &[a, b]);

    let err = s.group.try_advance().unwrap_err().unwrap();
    assert_eq!(err, GroupError::CycleNotReady.into());
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn settles_early_once_everyone_has_paid() {
    let env = Env::default();
    let (s, order) = active_circle(&env);
    everyone_pays(&s, &order);
    let recipient_before = s.balance(&order[0]);

    s.group.advance();

    assert_eq!(s.balance(&order[0]), recipient_before + AMOUNT * 3);
    let cycle = s.group.cycle(&1);
    assert!(cycle.settled);
    assert_eq!(cycle.payout, AMOUNT * 3);
    assert!(s.group.member(&order[0]).paid_out);
    assert_event_named(&env, "payout_released");
    assert_event_named(&env, "cycle_started");

    assert_eq!(s.group.state().current_cycle, 2);
    assert_eq!(s.group.cycle(&2).recipient, order[1]);
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn anyone_can_settle_a_ready_cycle() {
    let env = Env::default();
    let (s, order) = active_circle(&env);
    everyone_pays(&s, &order);

    s.group.advance();

    // `advance` asks for no signatures: a keeper or any member can call it.
    assert!(env.auths().is_empty());
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn a_missed_payment_is_covered_by_the_stake() {
    let env = Env::default();
    let (s, [a, b, c]) = active_circle(&env);
    everyone_pays(&s, &[a.clone(), b]);
    s.advance_time(DURATION);
    let recipient_before = s.balance(&a);

    s.group.advance();

    // The recipient still gets the full pot.
    assert_eq!(s.balance(&a), recipient_before + AMOUNT * 3);
    let defaulter = s.group.member(&c);
    assert_eq!(defaulter.stake, 0);
    assert_eq!(defaulter.missed_count, 1);
    assert_event_named(&env, "stake_slashed");
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn a_miss_with_no_stake_left_shrinks_the_pot() {
    let env = Env::default();
    let (s, [a, b, c]) = active_circle(&env);

    // Cycle 1: c misses and loses their whole stake.
    everyone_pays(&s, &[a.clone(), b.clone()]);
    s.advance_time(DURATION);
    s.group.advance();

    // Cycle 2: c misses again with nothing left to cover it.
    everyone_pays(&s, &[a, b.clone()]);
    s.advance_time(DURATION);
    let recipient_before = s.balance(&b);
    s.group.advance();

    assert_eq!(s.balance(&b), recipient_before + AMOUNT * 2);
    assert_eq!(s.group.cycle(&2).payout, AMOUNT * 2);
    assert_eq!(s.group.member(&c).missed_count, 2);
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn a_full_rotation_pays_everyone_once_and_refunds_stakes() {
    let env = Env::default();
    let (s, order) = active_circle(&env);

    for cycle in 1..=3u32 {
        assert_eq!(s.group.cycle(&cycle).recipient, order[(cycle - 1) as usize]);
        everyone_pays(&s, &order);
        s.group.advance();
    }

    let state = s.group.state();
    assert_eq!(state.status, GroupStatus::Completed);
    assert_event_named(&env, "group_completed");

    // Everyone paid 3 contributions, received one 3-contribution pot, and got
    // their stake back, so they end where they started.
    for member in &order {
        assert_eq!(s.balance(member), STARTING_BALANCE);
        assert!(s.group.member(member).paid_out);
        assert_eq!(s.group.member(member).stake, 0);
    }
    assert_eq!(s.balance(&s.group.address), 0);
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn nothing_can_happen_after_completion() {
    let env = Env::default();
    let (s, order) = active_circle(&env);
    for _ in 1..=3 {
        everyone_pays(&s, &order);
        s.group.advance();
    }

    let err = s.group.try_advance().unwrap_err().unwrap();
    assert_eq!(err, GroupError::NotActive.into());
    let err = s.group.try_contribute(&order[0]).unwrap_err().unwrap();
    assert_eq!(err, GroupError::NotActive.into());
}
