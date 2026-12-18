//! End-to-end circle scenarios beyond the core spec: early starts, exact event
//! data, and stakes after defaults.

use super::fixtures::{assert_last_event, Setup, AMOUNT, DURATION, STARTING_BALANCE};
use crate::GroupStatus;
use soroban_sdk::{testutils::Events as _, Env, IntoVal, Map, Symbol, Val};

fn data(env: &Env, fields: &[(&str, Val)]) -> Val {
    let mut map = Map::<Symbol, Val>::new(env);
    for (name, value) in fields {
        map.set(Symbol::new(env, name), *value);
    }
    map.into_val(env)
}

fn val<T: IntoVal<Env, Val>>(env: &Env, value: T) -> Val {
    value.into_val(env)
}

#[test]
fn an_early_start_runs_one_cycle_per_member() {
    let env = Env::default();
    let s = Setup::new(&env, 5);
    let joined = s.join_members(1);
    s.group.start();
    let order = [s.initiator.clone(), joined[0].clone()];

    for _ in 0..2 {
        for member in &order {
            s.group.contribute(member);
        }
        s.group.advance();
    }

    assert_eq!(s.group.state().status, GroupStatus::Completed);
    for member in &order {
        assert_eq!(s.balance(member), STARTING_BALANCE);
    }
    assert_eq!(s.balance(&s.group.address), 0);
}

#[test]
fn join_publishes_the_new_members_position_and_stake() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let member = s.funded_account();

    s.group.join(&member);

    assert_last_event(
        &env,
        &s.group.address,
        (Symbol::new(&env, "member_joined"), member).into_val(&env),
        data(
            &env,
            &[("position", val(&env, 1u32)), ("stake", val(&env, AMOUNT))],
        ),
    );
}

#[test]
fn settling_publishes_the_payout_then_the_next_cycle() {
    let env = Env::default();
    let s = Setup::new(&env, 2);
    let joined = s.join_members(1);
    s.group.contribute(&s.initiator);
    s.group.contribute(&joined[0]);
    let now = s.env.ledger().timestamp();

    s.group.advance();

    let events = env.events().all();
    let n = events.len();
    let payout = events.get(n - 2).unwrap();
    let expected_topics: soroban_sdk::Vec<Val> =
        (Symbol::new(&env, "payout_released"), s.initiator.clone()).into_val(&env);
    assert_eq!(
        soroban_sdk::vec![&env, payout],
        soroban_sdk::vec![
            &env,
            (
                s.group.address.clone(),
                expected_topics,
                data(
                    &env,
                    &[
                        ("cycle", val(&env, 1u32)),
                        ("amount", val(&env, AMOUNT * 2))
                    ]
                ),
            )
        ]
    );
    assert_last_event(
        &env,
        &s.group.address,
        (Symbol::new(&env, "cycle_started"), 2u32).into_val(&env),
        data(
            &env,
            &[
                ("recipient", val(&env, joined[0].clone())),
                ("deadline", val(&env, now + DURATION)),
            ],
        ),
    );
}

#[test]
fn the_last_settlement_publishes_completion() {
    let env = Env::default();
    let s = Setup::new(&env, 2);
    let joined = s.join_members(1);
    let order = [s.initiator.clone(), joined[0].clone()];
    for _ in 0..2 {
        for member in &order {
            s.group.contribute(member);
        }
        s.group.advance();
    }

    assert_last_event(
        &env,
        &s.group.address,
        (Symbol::new(&env, "group_completed"),).into_val(&env),
        data(
            &env,
            &[("completed_at", val(&env, s.env.ledger().timestamp()))],
        ),
    );
}

#[test]
fn a_defaulter_gets_no_stake_back_and_everyone_else_does() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let joined = s.join_members(2);
    let (a, b, c) = (s.initiator.clone(), joined[0].clone(), joined[1].clone());

    // Cycle 1: c misses and loses their stake. Cycles 2 and 3: everyone pays.
    s.group.contribute(&a);
    s.group.contribute(&b);
    s.advance_time(DURATION);
    s.group.advance();
    for _ in 0..2 {
        for member in [&a, &b, &c] {
            s.group.contribute(member);
        }
        s.group.advance();
    }

    // Everyone ends where they started. a and b paid 3 contributions, got a
    // pot of 3 and their stake back. c paid 2 contributions, lost the stake
    // (which paid the missed contribution) and got a pot of 3.
    assert_eq!(s.balance(&a), STARTING_BALANCE);
    assert_eq!(s.balance(&b), STARTING_BALANCE);
    assert_eq!(s.balance(&c), STARTING_BALANCE);
    assert_eq!(s.group.member(&c).missed_count, 1);
    assert_eq!(s.balance(&s.group.address), 0);
}

#[test]
fn nobody_paying_still_settles_after_the_deadline() {
    let env = Env::default();
    let s = Setup::new(&env, 2);
    let joined = s.join_members(1);
    let before = s.balance(&s.initiator);
    s.advance_time(DURATION);

    s.group.advance();

    // Both stakes covered the two missing contributions.
    assert_eq!(s.balance(&s.initiator), before + AMOUNT * 2);
    assert_eq!(s.group.cycle(&1).payout, AMOUNT * 2);
    for member in [&s.initiator, &joined[0]] {
        assert_eq!(s.group.member(member).stake, 0);
        assert_eq!(s.group.member(member).missed_count, 1);
    }
}
