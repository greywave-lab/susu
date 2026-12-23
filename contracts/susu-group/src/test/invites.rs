//! Invite-only circles: the initiator invites addresses, and only those can join.

extern crate std;

use super::fixtures::{assert_event_named, Setup};
use crate::{membership::MAX_INVITES_PER_CALL, GroupError, GroupStatus};
use soroban_sdk::{
    testutils::{Address as _, Events as _},
    vec, Address, Env, Vec,
};

fn addresses(env: &Env, count: u32) -> Vec<Address> {
    let mut list = Vec::new(env);
    for _ in 0..count {
        list.push_back(Address::generate(env));
    }
    list
}

#[test]
fn stores_invite_only_in_the_config() {
    let env = Env::default();
    let s = Setup::invite_only(&env, 3);

    assert!(s.group.config().invite_only);
}

#[test]
fn joining_an_invite_only_circle_without_an_invite_fails() {
    let env = Env::default();
    let s = Setup::invite_only(&env, 3);
    let stranger = s.funded_account();

    let err = s.group.try_join(&stranger).unwrap_err().unwrap();
    assert_eq!(err, GroupError::NotInvited.into());
}

#[test]
fn an_invited_address_can_join() {
    let env = Env::default();
    let s = Setup::invite_only(&env, 3);
    let friend = s.funded_account();

    s.group.invite(&vec![&env, friend.clone()]);
    assert_event_named(&env, "member_invited");
    assert!(s.group.is_invited(&friend));

    s.group.join(&friend);
    assert_eq!(s.group.member(&friend).position, 1);
}

#[test]
fn an_open_circle_needs_no_invite() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let stranger = s.funded_account();

    s.group.join(&stranger);

    assert_eq!(s.group.state().member_count, 2);
}

#[test]
fn inviting_needs_the_initiator() {
    let env = Env::default();
    let s = Setup::invite_only(&env, 3);

    s.group.invite(&addresses(&env, 1));

    assert!(env.auths().iter().any(|(who, _)| *who == s.initiator));
}

#[test]
fn nobody_else_can_invite() {
    let env = Env::default();
    let s = Setup::invite_only(&env, 3);
    let friend = Address::generate(&env);
    env.set_auths(&[]);

    assert!(s.group.try_invite(&vec![&env, friend.clone()]).is_err());
    assert!(!s.group.is_invited(&friend));
}

#[test]
fn inviting_to_an_open_circle_fails() {
    let env = Env::default();
    let s = Setup::new(&env, 3);

    let err = s
        .group
        .try_invite(&addresses(&env, 1))
        .unwrap_err()
        .unwrap();
    assert_eq!(err, GroupError::NotInviteOnly.into());
}

#[test]
fn inviting_up_to_the_batch_limit_works() {
    let env = Env::default();
    let s = Setup::invite_only(&env, 3);
    let batch = addresses(&env, MAX_INVITES_PER_CALL);

    s.group.invite(&batch);

    for address in batch.iter() {
        assert!(s.group.is_invited(&address));
    }
}

#[test]
fn inviting_more_than_the_batch_limit_fails() {
    let env = Env::default();
    let s = Setup::invite_only(&env, 3);

    let err = s
        .group
        .try_invite(&addresses(&env, MAX_INVITES_PER_CALL + 1))
        .unwrap_err()
        .unwrap();
    assert_eq!(err, GroupError::TooManyInvites.into());
}

#[test]
fn inviting_twice_is_harmless_and_announces_once() {
    let env = Env::default();
    let s = Setup::invite_only(&env, 3);
    let friend = Address::generate(&env);

    s.group.invite(&vec![&env, friend.clone()]);
    s.group.invite(&vec![&env, friend.clone()]);

    let invited_events = env
        .events()
        .all()
        .iter()
        .filter(|(contract, _, _)| *contract == s.group.address)
        .count();
    assert_eq!(invited_events, 0, "re-inviting publishes no event");
    assert!(s.group.is_invited(&friend));
}

#[test]
fn inviting_after_the_circle_starts_fails() {
    let env = Env::default();
    let s = Setup::invite_only(&env, 2);
    let friend = s.funded_account();
    s.group.invite(&vec![&env, friend.clone()]);
    s.group.join(&friend);
    assert_eq!(s.group.state().status, GroupStatus::Active);

    let err = s
        .group
        .try_invite(&addresses(&env, 1))
        .unwrap_err()
        .unwrap();
    assert_eq!(err, GroupError::NotForming.into());
}

#[test]
fn a_revoked_invite_can_no_longer_join() {
    let env = Env::default();
    let s = Setup::invite_only(&env, 3);
    let friend = s.funded_account();
    s.group.invite(&vec![&env, friend.clone()]);

    s.group.revoke_invite(&friend);
    assert_event_named(&env, "invite_revoked");

    assert!(!s.group.is_invited(&friend));
    let err = s.group.try_join(&friend).unwrap_err().unwrap();
    assert_eq!(err, GroupError::NotInvited.into());
}

#[test]
fn revoking_needs_the_initiator() {
    let env = Env::default();
    let s = Setup::invite_only(&env, 3);
    let friend = Address::generate(&env);
    s.group.invite(&vec![&env, friend.clone()]);
    env.set_auths(&[]);

    assert!(s.group.try_revoke_invite(&friend).is_err());
    assert!(s.group.is_invited(&friend));
}

#[test]
fn revoking_does_not_remove_a_member_who_already_joined() {
    let env = Env::default();
    let s = Setup::invite_only(&env, 3);
    let friend = s.funded_account();
    s.group.invite(&vec![&env, friend.clone()]);
    s.group.join(&friend);

    s.group.revoke_invite(&friend);

    assert_eq!(s.group.member(&friend).position, 1);
}

#[test]
fn revoking_on_an_open_circle_fails() {
    let env = Env::default();
    let s = Setup::new(&env, 3);

    let err = s
        .group
        .try_revoke_invite(&Address::generate(&env))
        .unwrap_err()
        .unwrap();
    assert_eq!(err, GroupError::NotInviteOnly.into());
}

#[test]
fn nobody_is_invited_by_default() {
    let env = Env::default();
    let s = Setup::invite_only(&env, 3);

    assert!(!s.group.is_invited(&Address::generate(&env)));
}
