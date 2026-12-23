use super::fixtures::{Setup, AMOUNT, DURATION};
use crate::{GroupStatus, SusuGroup};
use soroban_sdk::{
    testutils::{Address as _, Ledger as _},
    Address, Env,
};
use susu_types::GroupConfig;

#[test]
fn stores_factory_initiator_and_config() {
    let env = Env::default();
    let s = Setup::new(&env, 4);

    assert_eq!(s.group.factory(), s.factory);
    assert_eq!(s.group.initiator(), s.initiator);
    assert_eq!(s.group.config(), s.config);
}

#[test]
fn starts_forming_with_no_cycle() {
    let env = Env::default();
    let s = Setup::new(&env, 4);

    let state = s.group.state();
    assert_eq!(state.status, GroupStatus::Forming);
    assert_eq!(state.current_cycle, 0);
    assert_eq!(state.started_at, 0);
}

#[test]
#[should_panic(expected = "Error(Contract, #1)")]
fn rejects_an_invalid_config() {
    let env = Env::default();
    env.mock_all_auths();
    let config = GroupConfig {
        token: Address::generate(&env),
        contribution_amount: AMOUNT,
        cycle_duration: DURATION,
        max_members: 1,
        first_due: None,
        invite_only: false,
    };
    env.register(
        SusuGroup,
        (Address::generate(&env), Address::generate(&env), config),
    );
}

#[test]
fn reading_a_missing_cycle_fails_with_cycle_not_found() {
    let env = Env::default();
    let s = Setup::new(&env, 4);

    let err = s.group.try_cycle(&1).unwrap_err().unwrap();
    assert_eq!(err, crate::GroupError::CycleNotFound.into());
}

#[test]
fn reading_a_non_member_fails_with_not_member() {
    let env = Env::default();
    let s = Setup::new(&env, 4);

    let err = s
        .group
        .try_member(&Address::generate(&env))
        .unwrap_err()
        .unwrap();
    assert_eq!(err, crate::GroupError::NotMember.into());
}

#[test]
fn deployment_needs_the_factory_and_initiator_to_authorize() {
    let env = Env::default();
    let s = Setup::new(&env, 4);

    // A circle can't claim to come from a factory that didn't deploy it.
    assert!(env.auths().iter().any(|(who, _)| *who == s.factory));
    assert!(env.auths().iter().any(|(who, _)| *who == s.initiator));
}

#[test]
#[should_panic(expected = "Error(Contract, #1)")]
fn rejects_a_first_due_date_that_is_not_in_the_future() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|ledger| ledger.timestamp = 1_000);
    let config = GroupConfig {
        token: Address::generate(&env),
        contribution_amount: AMOUNT,
        cycle_duration: DURATION,
        max_members: 3,
        first_due: Some(1_000),
        invite_only: false,
    };
    env.register(
        SusuGroup,
        (Address::generate(&env), Address::generate(&env), config),
    );
}
