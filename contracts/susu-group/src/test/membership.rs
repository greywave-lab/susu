//! Behaviour spec for joining, leaving and starting a circle.
//! Implemented in `feat/group-contract-core`.

use super::fixtures::{assert_event_named, Setup, AMOUNT, DURATION, STARTING_BALANCE};
use crate::{GroupError, GroupStatus};
use soroban_sdk::{testutils::Address as _, vec, Address, Env};

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn initiator_joins_as_first_member_at_creation() {
    let env = Env::default();
    let s = Setup::new(&env, 3);

    assert_eq!(s.group.members(), vec![&env, s.initiator.clone()]);
    assert_eq!(s.group.member(&s.initiator).position, 0);
    assert_eq!(s.group.member(&s.initiator).stake, AMOUNT);
    assert_eq!(s.balance(&s.initiator), STARTING_BALANCE - AMOUNT);
    assert_eq!(s.balance(&s.group.address), AMOUNT);
    assert_eq!(s.group.state().member_count, 1);
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn join_locks_stake_and_takes_the_next_position() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let member = s.funded_account();

    s.group.join(&member);

    let state = s.group.member(&member);
    assert_eq!(state.position, 1);
    assert_eq!(state.stake, AMOUNT);
    assert!(!state.paid_out);
    assert_eq!(state.missed_count, 0);
    assert_eq!(s.balance(&member), STARTING_BALANCE - AMOUNT);
    assert_eq!(s.group.members(), vec![&env, s.initiator.clone(), member]);
    assert_event_named(&env, "member_joined");
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn join_requires_the_members_signature() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let member = s.funded_account();

    s.group.join(&member);

    assert!(env.auths().iter().any(|(who, _)| *who == member));
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn joining_twice_fails() {
    let env = Env::default();
    let s = Setup::new(&env, 3);

    let err = s.group.try_join(&s.initiator).unwrap_err().unwrap();
    assert_eq!(err, GroupError::AlreadyMember.into());
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn filling_the_circle_starts_it_and_cycle_one() {
    let env = Env::default();
    let s = Setup::new(&env, 3);

    s.join_members(2);

    let state = s.group.state();
    assert_eq!(state.status, GroupStatus::Active);
    assert_eq!(state.current_cycle, 1);
    assert_eq!(state.member_count, 3);

    let cycle = s.group.cycle(&1);
    assert_eq!(cycle.recipient, s.initiator);
    assert_eq!(cycle.deadline, state.started_at + DURATION);
    assert_eq!(cycle.contributions, 0);
    assert!(!cycle.settled);
    assert_event_named(&env, "group_started");
    assert_event_named(&env, "cycle_started");
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn joining_after_the_start_fails() {
    let env = Env::default();
    let s = Setup::new(&env, 2);
    s.join_members(1);

    let late = s.funded_account();
    let err = s.group.try_join(&late).unwrap_err().unwrap();
    assert_eq!(err, GroupError::NotForming.into());
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn leave_refunds_the_stake_and_closes_the_gap() {
    let env = Env::default();
    let s = Setup::new(&env, 4);
    let members = s.join_members(2);
    let (leaver, stayer) = (&members[0], &members[1]);

    s.group.leave(leaver);

    assert_eq!(s.balance(leaver), STARTING_BALANCE);
    assert_eq!(
        s.group.members(),
        vec![&env, s.initiator.clone(), stayer.clone()]
    );
    assert_eq!(s.group.member(stayer).position, 1);
    assert_eq!(s.group.state().member_count, 2);
    assert!(s.group.try_member(leaver).is_err());
    assert_event_named(&env, "member_left");
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn leaving_when_not_a_member_fails() {
    let env = Env::default();
    let s = Setup::new(&env, 3);

    let err = s
        .group
        .try_leave(&Address::generate(&env))
        .unwrap_err()
        .unwrap();
    assert_eq!(err, GroupError::NotMember.into());
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn leaving_after_the_start_fails() {
    let env = Env::default();
    let s = Setup::new(&env, 2);
    let members = s.join_members(1);

    let err = s.group.try_leave(&members[0]).unwrap_err().unwrap();
    assert_eq!(err, GroupError::NotForming.into());
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn initiator_can_start_early_with_enough_members() {
    let env = Env::default();
    let s = Setup::new(&env, 5);
    s.join_members(1);

    s.group.start();

    assert!(env.auths().iter().any(|(who, _)| *who == s.initiator));
    let state = s.group.state();
    assert_eq!(state.status, GroupStatus::Active);
    assert_eq!(state.member_count, 2);
    assert_eq!(state.current_cycle, 1);
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn starting_with_too_few_members_fails() {
    let env = Env::default();
    let s = Setup::new(&env, 5);

    let err = s.group.try_start().unwrap_err().unwrap();
    assert_eq!(err, GroupError::NotEnoughMembers.into());
}

#[test]
#[ignore = "implemented in feat/group-contract-core"]
fn starting_twice_fails() {
    let env = Env::default();
    let s = Setup::new(&env, 2);
    s.join_members(1);

    let err = s.group.try_start().unwrap_err().unwrap();
    assert_eq!(err, GroupError::NotForming.into());
}
