//! Behaviour spec for the admin role. Implemented in `feat/factory-contract`.

use super::fixtures::{assert_event_named, Setup};
use crate::FactoryError;
use soroban_sdk::{testutils::Address as _, Address, BytesN, Env};

fn signed_by(env: &Env, who: &Address) -> bool {
    env.auths().iter().any(|(signer, _)| signer == who)
}

#[test]
#[ignore = "implemented in feat/factory-contract"]
fn admin_can_change_the_group_wasm_hash() {
    let env = Env::default();
    let s = Setup::new(&env);
    let new_hash = BytesN::from_array(&env, &[9; 32]);

    s.factory.set_group_wasm_hash(&new_hash);

    assert!(signed_by(&env, &s.admin));
    assert_eq!(s.factory.group_wasm_hash(), new_hash);
    assert_event_named(&env, "group_wasm_updated");
}

#[test]
#[ignore = "implemented in feat/factory-contract"]
fn admin_can_pause_and_unpause() {
    let env = Env::default();
    let s = Setup::new(&env);

    s.factory.pause();
    assert!(signed_by(&env, &s.admin));
    assert!(s.factory.is_paused());
    assert_event_named(&env, "pause_changed");

    s.factory.unpause();
    assert!(signed_by(&env, &s.admin));
    assert!(!s.factory.is_paused());
    assert_event_named(&env, "pause_changed");
}

#[test]
#[ignore = "implemented in feat/factory-contract"]
fn pausing_twice_fails() {
    let env = Env::default();
    let s = Setup::new(&env);
    s.factory.pause();

    let err = s.factory.try_pause().unwrap_err().unwrap();
    assert_eq!(err, FactoryError::Paused.into());
}

#[test]
#[ignore = "implemented in feat/factory-contract"]
fn unpausing_when_not_paused_fails() {
    let env = Env::default();
    let s = Setup::new(&env);

    let err = s.factory.try_unpause().unwrap_err().unwrap();
    assert_eq!(err, FactoryError::NotPaused.into());
}

#[test]
#[ignore = "implemented in feat/factory-contract"]
fn admin_transfer_takes_a_proposal_and_an_acceptance() {
    let env = Env::default();
    let s = Setup::new(&env);
    let next = Address::generate(&env);

    s.factory.propose_admin(&next);
    assert!(signed_by(&env, &s.admin));
    assert_eq!(s.factory.pending_admin(), Some(next.clone()));
    assert_eq!(s.factory.admin(), s.admin, "nothing changes until accepted");
    assert_event_named(&env, "admin_proposed");

    s.factory.accept_admin();
    assert!(signed_by(&env, &next));
    assert_eq!(s.factory.admin(), next);
    assert_eq!(s.factory.pending_admin(), None);
    assert_event_named(&env, "admin_transferred");
}

#[test]
#[ignore = "implemented in feat/factory-contract"]
fn accepting_with_no_proposal_fails() {
    let env = Env::default();
    let s = Setup::new(&env);

    let err = s.factory.try_accept_admin().unwrap_err().unwrap();
    assert_eq!(err, FactoryError::NoPendingAdmin.into());
}
