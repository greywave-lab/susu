//! Event shapes are what the backend indexer reads, so they are locked here:
//! first topic is the event name, then `#[topic]` fields, and the data is a
//! map keyed by field name.

use super::fixtures::{assert_last_event, placeholder_hash, Setup};
use crate::events::{
    AdminProposed, AdminTransferred, GroupCreated, GroupWasmUpdated, PauseChanged,
};
use soroban_sdk::{testutils::Address as _, Address, Env, IntoVal, Map, Symbol, Val};

fn sym(env: &Env, s: &str) -> Symbol {
    Symbol::new(env, s)
}

fn val<T: IntoVal<Env, Val>>(env: &Env, value: T) -> Val {
    value.into_val(env)
}

/// Event data as the map `#[contractevent]` publishes: field name to value.
fn data(env: &Env, fields: &[(&str, Val)]) -> Val {
    let mut map = Map::<Symbol, Val>::new(env);
    for (name, value) in fields {
        map.set(sym(env, name), *value);
    }
    map.into_val(env)
}

#[test]
fn group_created_shape() {
    let env = Env::default();
    let s = Setup::new(&env);
    let (config, _) = s.config(3);
    let initiator = Address::generate(&env);
    let group = Address::generate(&env);

    env.as_contract(&s.factory.address, || {
        GroupCreated {
            initiator: initiator.clone(),
            group: group.clone(),
            config: config.clone(),
        }
        .publish(&env)
    });

    assert_last_event(
        &env,
        &s.factory.address,
        (sym(&env, "group_created"), initiator, group).into_val(&env),
        data(&env, &[("config", val(&env, config))]),
    );
}

#[test]
fn group_wasm_updated_shape() {
    let env = Env::default();
    let s = Setup::new(&env);
    let hash = placeholder_hash(&env);

    env.as_contract(&s.factory.address, || {
        GroupWasmUpdated {
            wasm_hash: hash.clone(),
        }
        .publish(&env)
    });

    assert_last_event(
        &env,
        &s.factory.address,
        (sym(&env, "group_wasm_updated"),).into_val(&env),
        data(&env, &[("wasm_hash", val(&env, hash))]),
    );
}

#[test]
fn pause_changed_shape() {
    let env = Env::default();
    let s = Setup::new(&env);

    env.as_contract(&s.factory.address, || {
        PauseChanged { paused: true }.publish(&env)
    });

    assert_last_event(
        &env,
        &s.factory.address,
        (sym(&env, "pause_changed"),).into_val(&env),
        data(&env, &[("paused", val(&env, true))]),
    );
}

#[test]
fn admin_proposed_shape() {
    let env = Env::default();
    let s = Setup::new(&env);
    let new_admin = Address::generate(&env);

    env.as_contract(&s.factory.address, || {
        AdminProposed {
            current_admin: s.admin.clone(),
            new_admin: new_admin.clone(),
        }
        .publish(&env)
    });

    assert_last_event(
        &env,
        &s.factory.address,
        (sym(&env, "admin_proposed"), s.admin.clone()).into_val(&env),
        data(&env, &[("new_admin", val(&env, new_admin))]),
    );
}

#[test]
fn admin_transferred_shape() {
    let env = Env::default();
    let s = Setup::new(&env);
    let new_admin = Address::generate(&env);

    env.as_contract(&s.factory.address, || {
        AdminTransferred {
            previous_admin: s.admin.clone(),
            new_admin: new_admin.clone(),
        }
        .publish(&env)
    });

    assert_last_event(
        &env,
        &s.factory.address,
        (sym(&env, "admin_transferred"), s.admin.clone()).into_val(&env),
        data(&env, &[("new_admin", val(&env, new_admin))]),
    );
}
