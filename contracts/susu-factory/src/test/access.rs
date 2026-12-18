use super::fixtures::Setup;
use crate::{
    access::{self, Role},
    storage,
};
use soroban_sdk::{testutils::Address as _, Address, Env};

#[test]
fn has_role_matches_admin_and_pending_admin() {
    let env = Env::default();
    let s = Setup::new(&env);
    let next = Address::generate(&env);

    env.as_contract(&s.factory.address, || {
        assert!(access::has_role(&env, &s.admin, Role::Admin));
        assert!(!access::has_role(&env, &next, Role::Admin));
        assert!(!access::has_role(&env, &next, Role::PendingAdmin));

        storage::set_pending_admin(&env, &next);
        assert!(access::has_role(&env, &next, Role::PendingAdmin));
        assert!(!access::has_role(&env, &s.admin, Role::PendingAdmin));
    });
}

#[test]
fn require_admin_returns_the_admin() {
    let env = Env::default();
    let s = Setup::new(&env);

    let who = env.as_contract(&s.factory.address, || access::require_admin(&env));
    assert_eq!(who, s.admin);
}

#[test]
fn require_pending_admin_returns_the_pending_admin() {
    let env = Env::default();
    let s = Setup::new(&env);
    let next = Address::generate(&env);

    let who = env.as_contract(&s.factory.address, || {
        storage::set_pending_admin(&env, &next);
        access::require_pending_admin(&env)
    });
    assert_eq!(who, next);
}

#[test]
#[should_panic(expected = "Error(Contract, #3)")]
fn require_pending_admin_fails_with_no_proposal() {
    let env = Env::default();
    let s = Setup::new(&env);

    env.as_contract(&s.factory.address, || access::require_pending_admin(&env));
}
