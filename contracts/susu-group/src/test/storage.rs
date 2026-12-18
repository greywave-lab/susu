use super::fixtures::{Setup, AMOUNT};
use crate::{
    storage,
    types::{CycleState, MemberState},
};
use soroban_sdk::{testutils::Address as _, Address, Env};

#[test]
fn member_round_trip_and_removal() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let member = Address::generate(&env);
    let state = MemberState {
        position: 2,
        stake: AMOUNT,
        paid_out: true,
        missed_count: 1,
    };

    env.as_contract(&s.group.address, || {
        assert_eq!(storage::member(&env, &member), None);
        storage::set_member(&env, &member, &state);
        assert_eq!(storage::member(&env, &member), Some(state.clone()));
        storage::remove_member(&env, &member);
        assert_eq!(storage::member(&env, &member), None);
    });
}

#[test]
fn cycle_round_trip() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let cycle = CycleState {
        number: 1,
        recipient: s.initiator.clone(),
        deadline: 42,
        contributions: 2,
        settled: false,
        payout: 0,
    };

    env.as_contract(&s.group.address, || {
        assert_eq!(storage::cycle(&env, 1), None);
        storage::set_cycle(&env, &cycle);
        assert_eq!(storage::cycle(&env, 1), Some(cycle.clone()));
    });
}

#[test]
fn contributions_are_tracked_per_cycle_and_member() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let a = Address::generate(&env);
    let b = Address::generate(&env);

    env.as_contract(&s.group.address, || {
        storage::set_contributed(&env, 1, &a);
        assert!(storage::has_contributed(&env, 1, &a));
        assert!(!storage::has_contributed(&env, 1, &b));
        assert!(!storage::has_contributed(&env, 2, &a));
    });
}
