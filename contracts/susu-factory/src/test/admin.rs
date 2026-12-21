//! Behaviour spec for the admin role. Implemented in `feat/factory-contract`.

use super::fixtures::{assert_event_named, Setup};
use crate::FactoryError;
use soroban_sdk::{testutils::Address as _, Address, BytesN, Env};

fn signed_by(env: &Env, who: &Address) -> bool {
    env.auths().iter().any(|(signer, _)| signer == who)
}

#[test]
fn admin_can_change_the_group_wasm_hash() {
    let env = Env::default();
    let s = Setup::new(&env);
    let new_hash = BytesN::from_array(&env, &[9; 32]);

    s.factory.set_group_wasm_hash(&new_hash);
    // Events and auths only cover the most recent call, so check them first.
    assert!(signed_by(&env, &s.admin));
    assert_event_named(&env, "group_wasm_updated");

    assert_eq!(s.factory.group_wasm_hash(), new_hash);
}

#[test]
fn admin_can_pause_and_unpause() {
    let env = Env::default();
    let s = Setup::new(&env);

    // Events and auths only cover the most recent call, so check them first.
    s.factory.pause();
    assert!(signed_by(&env, &s.admin));
    assert_event_named(&env, "pause_changed");
    assert!(s.factory.is_paused());

    s.factory.unpause();
    assert!(signed_by(&env, &s.admin));
    assert_event_named(&env, "pause_changed");
    assert!(!s.factory.is_paused());
}

#[test]
fn pausing_twice_fails() {
    let env = Env::default();
    let s = Setup::new(&env);
    s.factory.pause();

    let err = s.factory.try_pause().unwrap_err().unwrap();
    assert_eq!(err, FactoryError::Paused.into());
}

#[test]
fn unpausing_when_not_paused_fails() {
    let env = Env::default();
    let s = Setup::new(&env);

    let err = s.factory.try_unpause().unwrap_err().unwrap();
    assert_eq!(err, FactoryError::NotPaused.into());
}

#[test]
fn admin_transfer_takes_a_proposal_and_an_acceptance() {
    let env = Env::default();
    let s = Setup::new(&env);
    let next = Address::generate(&env);

    // Events and auths only cover the most recent call, so check them first.
    s.factory.propose_admin(&next);
    assert!(signed_by(&env, &s.admin));
    assert_event_named(&env, "admin_proposed");
    assert_eq!(s.factory.pending_admin(), Some(next.clone()));
    assert_eq!(s.factory.admin(), s.admin, "nothing changes until accepted");

    s.factory.accept_admin();
    assert!(signed_by(&env, &next));
    assert_event_named(&env, "admin_transferred");
    assert_eq!(s.factory.admin(), next);
    assert_eq!(s.factory.pending_admin(), None);
}

#[test]
fn accepting_with_no_proposal_fails() {
    let env = Env::default();
    let s = Setup::new(&env);

    let err = s.factory.try_accept_admin().unwrap_err().unwrap();
    assert_eq!(err, FactoryError::NoPendingAdmin.into());
}

/// Calls `fn_name` on the factory with only `who`'s signature mocked.
fn as_only(
    env: &Env,
    s: &Setup,
    who: &Address,
    fn_name: &str,
    args: soroban_sdk::Vec<soroban_sdk::Val>,
) {
    env.mock_auths(&[soroban_sdk::testutils::MockAuth {
        address: who,
        invoke: &soroban_sdk::testutils::MockAuthInvoke {
            contract: &s.factory.address,
            fn_name,
            args,
            sub_invokes: &[],
        },
    }]);
}

#[test]
fn admin_actions_record_only_the_admins_signature() {
    let env = Env::default();
    let s = Setup::new(&env);

    s.factory.pause();

    let auths = env.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, s.admin);
}

#[test]
fn a_stranger_cannot_change_the_group_wasm_hash() {
    use soroban_sdk::IntoVal;
    let env = Env::default();
    let s = Setup::new(&env);
    let stranger = Address::generate(&env);
    let hash = BytesN::from_array(&env, &[9; 32]);

    as_only(
        &env,
        &s,
        &stranger,
        "set_group_wasm_hash",
        (hash.clone(),).into_val(&env),
    );

    assert!(s.factory.try_set_group_wasm_hash(&hash).is_err());
}

#[test]
fn a_stranger_cannot_pause() {
    use soroban_sdk::IntoVal;
    let env = Env::default();
    let s = Setup::new(&env);
    let stranger = Address::generate(&env);

    as_only(&env, &s, &stranger, "pause", ().into_val(&env));

    assert!(s.factory.try_pause().is_err());
}

#[test]
fn only_the_proposed_admin_can_accept() {
    use soroban_sdk::IntoVal;
    let env = Env::default();
    let s = Setup::new(&env);
    let next = Address::generate(&env);
    let stranger = Address::generate(&env);
    s.factory.propose_admin(&next);

    as_only(&env, &s, &stranger, "accept_admin", ().into_val(&env));

    assert!(s.factory.try_accept_admin().is_err());
}
