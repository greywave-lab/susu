extern crate std;

use crate::{GroupConfig, MAX_CYCLE_DURATION, MAX_MEMBERS, MIN_CYCLE_DURATION, MIN_MEMBERS};
use soroban_sdk::{testutils::Address as _, Address, Env};

fn config(env: &Env) -> GroupConfig {
    GroupConfig {
        token: Address::generate(env),
        contribution_amount: 100,
        cycle_duration: MIN_CYCLE_DURATION,
        max_members: MIN_MEMBERS,
    }
}

#[test]
fn accepts_a_config_within_limits() {
    let env = Env::default();
    assert!(config(&env).is_valid());
}

#[test]
fn accepts_both_ends_of_each_range() {
    let env = Env::default();
    let at_max = GroupConfig {
        cycle_duration: MAX_CYCLE_DURATION,
        max_members: MAX_MEMBERS,
        ..config(&env)
    };
    assert!(at_max.is_valid());
}

#[test]
fn rejects_member_counts_outside_limits() {
    let env = Env::default();
    for max_members in [0, MIN_MEMBERS - 1, MAX_MEMBERS + 1] {
        let bad = GroupConfig {
            max_members,
            ..config(&env)
        };
        assert!(
            !bad.is_valid(),
            "max_members {max_members} should be rejected"
        );
    }
}

#[test]
fn rejects_cycle_durations_outside_limits() {
    let env = Env::default();
    for cycle_duration in [0, MIN_CYCLE_DURATION - 1, MAX_CYCLE_DURATION + 1] {
        let bad = GroupConfig {
            cycle_duration,
            ..config(&env)
        };
        assert!(
            !bad.is_valid(),
            "cycle_duration {cycle_duration} should be rejected"
        );
    }
}

#[test]
fn rejects_non_positive_contributions() {
    let env = Env::default();
    for contribution_amount in [0, -1] {
        let bad = GroupConfig {
            contribution_amount,
            ..config(&env)
        };
        assert!(
            !bad.is_valid(),
            "amount {contribution_amount} should be rejected"
        );
    }
}
