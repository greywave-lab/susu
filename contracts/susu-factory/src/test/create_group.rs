//! Behaviour spec for deploying circles. Implemented in `feat/factory-contract`.
//! These tests deploy the real group contract; see `mod.rs` for how to build it.

use super::fixtures::{assert_event_named, Setup, AMOUNT};
use crate::FactoryError;
use soroban_sdk::{testutils::Ledger as _, vec, Env};
use susu_group::{GroupStatus, SusuGroupClient};

#[test]
fn deploys_a_circle_with_the_given_config() {
    let env = Env::default();
    let s = Setup::with_group_wasm(&env);
    let (config, token) = s.config(4);
    let initiator = s.funded_initiator(&token);

    let address = s.factory.create_group(&initiator, &config);
    // Events and auths only cover the most recent call, so check them first.
    assert_event_named(&env, "group_created");

    let group = SusuGroupClient::new(&env, &address);
    assert_eq!(group.factory(), s.factory.address);
    assert_eq!(group.initiator(), initiator);
    assert_eq!(group.config(), config);
    assert_eq!(group.state().status, GroupStatus::Forming);
}

#[test]
fn the_initiator_signs_and_becomes_the_first_member() {
    let env = Env::default();
    let s = Setup::with_group_wasm(&env);
    let (config, token) = s.config(4);
    let initiator = s.funded_initiator(&token);

    let address = s.factory.create_group(&initiator, &config);

    assert!(env.auths().iter().any(|(who, _)| *who == initiator));
    let group = SusuGroupClient::new(&env, &address);
    assert_eq!(group.members(), vec![&env, initiator.clone()]);
    assert_eq!(group.member(&initiator).stake, AMOUNT);
}

#[test]
fn registers_the_circle() {
    let env = Env::default();
    let s = Setup::with_group_wasm(&env);
    let (config, token) = s.config(4);
    let initiator = s.funded_initiator(&token);

    let address = s.factory.create_group(&initiator, &config);

    assert!(s.factory.is_group(&address));
    let record = s.factory.group(&address);
    assert_eq!(record.group, address);
    assert_eq!(record.initiator, initiator);
    assert_eq!(record.created_at, env.ledger().timestamp());
    assert_eq!(s.factory.initiator_group_count(&initiator), 1);
    assert_eq!(
        s.factory.initiator_groups(&initiator, &0, &10),
        vec![&env, address]
    );
}

#[test]
fn each_circle_gets_its_own_contract() {
    let env = Env::default();
    let s = Setup::with_group_wasm(&env);
    let (config, token) = s.config(4);
    let initiator = s.funded_initiator(&token);

    let first = s.factory.create_group(&initiator, &config);
    let second = s.factory.create_group(&initiator, &config);

    assert_ne!(first, second);
    assert_eq!(s.factory.initiator_group_count(&initiator), 2);
}

#[test]
fn creating_while_paused_fails() {
    let env = Env::default();
    let s = Setup::with_group_wasm(&env);
    let (config, token) = s.config(4);
    let initiator = s.funded_initiator(&token);
    s.factory.pause();

    let err = s
        .factory
        .try_create_group(&initiator, &config)
        .unwrap_err()
        .unwrap();
    assert_eq!(err, FactoryError::Paused.into());
}

#[test]
fn an_invalid_config_fails_with_the_factorys_own_error() {
    let env = Env::default();
    let s = Setup::with_group_wasm(&env);
    let (mut config, token) = s.config(4);
    config.max_members = 1;
    let initiator = s.funded_initiator(&token);

    let err = s
        .factory
        .try_create_group(&initiator, &config)
        .unwrap_err()
        .unwrap();
    assert_eq!(err, FactoryError::InvalidConfig.into());
}

#[test]
fn a_first_due_date_that_is_not_in_the_future_fails_with_invalid_config() {
    let env = Env::default();
    let s = Setup::with_group_wasm(&env);
    env.ledger().with_mut(|ledger| ledger.timestamp = 1_000);
    let (mut config, token) = s.config(4);
    config.first_due = Some(1_000);
    let initiator = s.funded_initiator(&token);

    let err = s
        .factory
        .try_create_group(&initiator, &config)
        .unwrap_err()
        .unwrap();
    assert_eq!(err, FactoryError::InvalidConfig.into());
}

#[test]
fn deploys_an_invite_only_circle_with_a_first_due_date() {
    let env = Env::default();
    let s = Setup::with_group_wasm(&env);
    let (mut config, token) = s.config(4);
    config.first_due = Some(7 * 24 * 60 * 60);
    config.invite_only = true;
    let initiator = s.funded_initiator(&token);

    let group = SusuGroupClient::new(&env, &s.factory.create_group(&initiator, &config));

    assert_eq!(group.config(), config);
    assert_eq!(group.members(), vec![&env, initiator]);
}

#[test]
fn a_new_wasm_hash_only_affects_circles_created_afterwards() {
    let env = Env::default();
    let s = Setup::with_group_wasm(&env);
    let (config, token) = s.config(3);
    let initiator = s.funded_initiator(&token);
    let existing = s.factory.create_group(&initiator, &config);

    // Point new circles at code that was never uploaded.
    s.factory
        .set_group_wasm_hash(&soroban_sdk::BytesN::from_array(&env, &[9; 32]));

    // The existing circle keeps working on its own code.
    let group = SusuGroupClient::new(&env, &existing);
    let member = s.funded_initiator(&token);
    group.join(&member);
    assert_eq!(group.state().member_count, 2);

    // New circles use the new hash, which fails here because nothing was
    // uploaded under it.
    assert!(s.factory.try_create_group(&initiator, &config).is_err());
}

#[test]
fn different_initiators_get_different_circles() {
    let env = Env::default();
    let s = Setup::with_group_wasm(&env);
    let (config, token) = s.config(3);
    let a = s.funded_initiator(&token);
    let b = s.funded_initiator(&token);

    let first = s.factory.create_group(&a, &config);
    let second = s.factory.create_group(&b, &config);

    assert_ne!(first, second);
    assert_eq!(s.factory.group(&first).initiator, a);
    assert_eq!(s.factory.group(&second).initiator, b);
}
