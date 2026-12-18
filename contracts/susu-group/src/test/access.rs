extern crate std;

use super::fixtures::{Setup, AMOUNT};
use crate::{
    access::{self, Role},
    storage,
    types::MemberState,
};
use soroban_sdk::{testutils::Address as _, Address, Env};

fn add_member(env: &Env, s: &Setup, member: &Address) {
    env.as_contract(&s.group.address, || {
        storage::set_member(
            env,
            member,
            &MemberState {
                position: 1,
                stake: AMOUNT,
                paid_out: false,
                missed_count: 0,
            },
        )
    });
}

#[test]
fn has_role_matches_stored_factory_and_initiator() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let stranger = Address::generate(&env);

    env.as_contract(&s.group.address, || {
        assert!(access::has_role(&env, &s.factory, Role::Factory));
        assert!(access::has_role(&env, &s.initiator, Role::Initiator));
        assert!(!access::has_role(&env, &stranger, Role::Factory));
        assert!(!access::has_role(&env, &stranger, Role::Initiator));
    });
}

#[test]
fn has_role_member_follows_membership() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let member = Address::generate(&env);

    env.as_contract(&s.group.address, || {
        assert!(!access::has_role(&env, &member, Role::Member))
    });
    add_member(&env, &s, &member);
    env.as_contract(&s.group.address, || {
        assert!(access::has_role(&env, &member, Role::Member))
    });
}

#[test]
fn require_initiator_returns_the_initiator() {
    let env = Env::default();
    let s = Setup::new(&env, 3);

    let who = env.as_contract(&s.group.address, || access::require_initiator(&env));
    assert_eq!(who, s.initiator);
}

#[test]
fn require_member_accepts_a_member() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let member = Address::generate(&env);
    add_member(&env, &s, &member);

    env.as_contract(&s.group.address, || access::require_member(&env, &member));
}

#[test]
#[should_panic(expected = "Error(Contract, #4)")]
fn require_member_rejects_a_non_member() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let stranger = Address::generate(&env);

    env.as_contract(&s.group.address, || access::require_member(&env, &stranger));
}
