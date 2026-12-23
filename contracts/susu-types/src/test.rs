extern crate std;

use crate::{
    GroupConfig, MAX_CYCLE_DURATION, MAX_FIRST_DUE_DELAY, MAX_MEMBERS, MIN_CYCLE_DURATION,
    MIN_MEMBERS,
};
use soroban_sdk::{testutils::Address as _, Address, Env};

fn config(env: &Env) -> GroupConfig {
    GroupConfig {
        token: Address::generate(env),
        contribution_amount: 100,
        cycle_duration: MIN_CYCLE_DURATION,
        max_members: MIN_MEMBERS,
        first_due: None,
        invite_only: false,
    }
}

/// Ledger time used by these tests.
const NOW: u64 = 1_000_000;

#[test]
fn accepts_a_config_within_limits() {
    let env = Env::default();
    assert!(config(&env).is_valid(NOW));
}

#[test]
fn accepts_both_ends_of_each_range() {
    let env = Env::default();
    let at_max = GroupConfig {
        cycle_duration: MAX_CYCLE_DURATION,
        max_members: MAX_MEMBERS,
        ..config(&env)
    };
    assert!(at_max.is_valid(NOW));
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
            !bad.is_valid(NOW),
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
            !bad.is_valid(NOW),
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
            !bad.is_valid(NOW),
            "amount {contribution_amount} should be rejected"
        );
    }
}

#[test]
fn accepts_a_first_due_date_in_the_future_up_to_a_year_ahead() {
    let env = Env::default();
    for first_due in [NOW + 1, NOW + MAX_FIRST_DUE_DELAY] {
        let good = GroupConfig {
            first_due: Some(first_due),
            ..config(&env)
        };
        assert!(
            good.is_valid(NOW),
            "first_due {first_due} should be accepted"
        );
    }
}

#[test]
fn rejects_a_first_due_date_now_in_the_past_or_too_far_ahead() {
    let env = Env::default();
    for first_due in [0, NOW - 1, NOW, NOW + MAX_FIRST_DUE_DELAY + 1] {
        let bad = GroupConfig {
            first_due: Some(first_due),
            ..config(&env)
        };
        assert!(
            !bad.is_valid(NOW),
            "first_due {first_due} should be rejected"
        );
    }
}

#[test]
fn invite_only_does_not_affect_validity() {
    let env = Env::default();
    let invite_only = GroupConfig {
        invite_only: true,
        ..config(&env)
    };
    assert!(invite_only.is_valid(NOW));
}
