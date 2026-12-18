//! Behaviour spec for deploying circles. Implemented in `feat/factory-contract`.
//! These tests deploy the real group contract; see `mod.rs` for how to build it.

use super::fixtures::{assert_event_named, Setup, AMOUNT};
use crate::FactoryError;
use soroban_sdk::{vec, Env};
use susu_group::{GroupStatus, SusuGroupClient};

#[test]
#[ignore = "implemented in feat/factory-contract"]
fn deploys_a_circle_with_the_given_config() {
    let env = Env::default();
    let s = Setup::with_group_wasm(&env);
    let (config, token) = s.config(4);
    let initiator = s.funded_initiator(&token);

    let address = s.factory.create_group(&initiator, &config);

    let group = SusuGroupClient::new(&env, &address);
    assert_eq!(group.factory(), s.factory.address);
    assert_eq!(group.initiator(), initiator);
    assert_eq!(group.config(), config);
    assert_eq!(group.state().status, GroupStatus::Forming);
    assert_event_named(&env, "group_created");
}

#[test]
#[ignore = "implemented in feat/factory-contract"]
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
#[ignore = "implemented in feat/factory-contract"]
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
#[ignore = "implemented in feat/factory-contract"]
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
#[ignore = "implemented in feat/factory-contract"]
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
#[ignore = "implemented in feat/factory-contract"]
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
