//! Creating circles and recording them in the registry.

use crate::{deploy, errors::FactoryError, events::GroupCreated, storage, types::GroupRecord};
use soroban_sdk::{panic_with_error, Address, Env};
use susu_types::GroupConfig;

/// Deploys a circle for `initiator` and registers it. Returns its address.
pub fn create_group(env: &Env, initiator: &Address, config: &GroupConfig) -> Address {
    initiator.require_auth();
    if storage::is_paused(env) {
        panic_with_error!(env, FactoryError::Paused);
    }
    if !config.is_valid(env.ledger().timestamp()) {
        panic_with_error!(env, FactoryError::InvalidConfig);
    }

    let index = storage::initiator_group_count(env, initiator);
    let salt = deploy::salt(env, initiator, index);
    let wasm_hash = storage::group_wasm_hash(env);
    let group = deploy::deploy_group(env, &wasm_hash, salt, initiator, config);

    register(env, &group, initiator);
    GroupCreated {
        initiator: initiator.clone(),
        group: group.clone(),
        config: config.clone(),
    }
    .publish(env);

    group
}

fn register(env: &Env, group: &Address, initiator: &Address) {
    storage::set_group(
        env,
        &GroupRecord {
            group: group.clone(),
            initiator: initiator.clone(),
            created_at: env.ledger().timestamp(),
        },
    );
    storage::push_initiator_group(env, initiator, group);
}
