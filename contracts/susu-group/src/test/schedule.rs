//! The first due date: cycle 1's deadline, and who may start a circle that
//! isn't full yet.

use super::fixtures::{assert_event_named, Setup, DURATION};
use crate::{GroupError, GroupStatus};
use soroban_sdk::Env;

/// A due date a few days after creation (ledger time starts at 0 in tests).
const DUE: u64 = 3 * 24 * 60 * 60;

#[test]
fn stores_the_first_due_date_in_the_config() {
    let env = Env::default();
    let s = Setup::due_at(&env, 3, DUE);

    assert_eq!(s.group.config().first_due, Some(DUE));
}

#[test]
fn cycle_one_is_due_on_the_first_due_date_when_the_circle_fills_before_it() {
    let env = Env::default();
    let s = Setup::due_at(&env, 3, DUE);

    s.join_members(2);

    assert_eq!(s.group.state().status, GroupStatus::Active);
    assert_eq!(s.group.cycle(&1).deadline, DUE);
}

#[test]
fn cycle_one_is_due_on_the_first_due_date_when_the_initiator_starts_early() {
    let env = Env::default();
    let s = Setup::due_at(&env, 4, DUE);
    s.join_members(1);

    s.group.start();

    assert_eq!(s.group.cycle(&1).deadline, DUE);
}

#[test]
fn without_a_first_due_date_cycle_one_lasts_one_cycle_from_the_start() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    s.advance_time(500);

    s.join_members(2);

    assert_eq!(s.group.cycle(&1).deadline, 500 + DURATION);
}

#[test]
fn once_the_first_due_date_has_passed_cycle_one_lasts_one_cycle_from_the_start() {
    let env = Env::default();
    let s = Setup::due_at(&env, 4, DUE);
    s.join_members(1);
    s.advance_time(DUE + 10);

    s.group.start();

    assert_eq!(s.group.cycle(&1).deadline, DUE + 10 + DURATION);
}

#[test]
fn later_cycles_last_one_cycle_from_when_the_previous_one_settles() {
    let env = Env::default();
    let s = Setup::due_at(&env, 2, DUE);
    s.join_members(1);
    s.advance_time(DUE);

    s.group.advance();

    assert_eq!(s.group.cycle(&2).deadline, DUE + DURATION);
}

#[test]
fn before_the_first_due_date_starting_needs_the_initiator() {
    let env = Env::default();
    let s = Setup::due_at(&env, 4, DUE);
    s.join_members(1);

    s.group.start();

    assert!(env.auths().iter().any(|(who, _)| *who == s.initiator));
}

#[test]
fn before_the_first_due_date_nobody_else_can_start_the_circle() {
    let env = Env::default();
    let s = Setup::due_at(&env, 4, DUE);
    s.join_members(1);
    env.set_auths(&[]);

    assert!(s.group.try_start().is_err());
    assert_eq!(s.group.state().status, GroupStatus::Forming);
}

#[test]
fn from_the_first_due_date_anyone_can_start_the_circle_without_signing() {
    let env = Env::default();
    let s = Setup::due_at(&env, 4, DUE);
    s.join_members(1);
    s.advance_time(DUE);
    env.set_auths(&[]);

    s.group.start();
    assert_event_named(&env, "group_started");

    assert!(env.auths().is_empty());
    assert_eq!(s.group.state().status, GroupStatus::Active);
}

#[test]
fn starting_after_the_first_due_date_still_needs_two_members() {
    let env = Env::default();
    let s = Setup::due_at(&env, 4, DUE);
    s.advance_time(DUE);

    let err = s.group.try_start().unwrap_err().unwrap();
    assert_eq!(err, GroupError::NotEnoughMembers.into());
}

#[test]
fn starting_a_circle_that_already_started_fails() {
    let env = Env::default();
    let s = Setup::due_at(&env, 2, DUE);
    s.join_members(1);
    s.advance_time(DUE);

    let err = s.group.try_start().unwrap_err().unwrap();
    assert_eq!(err, GroupError::NotForming.into());
}
