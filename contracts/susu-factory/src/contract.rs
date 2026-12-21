use crate::{
    admin,
    errors::FactoryError,
    interface::SusuFactoryInterface,
    registry, storage,
    types::{GroupRecord, MAX_PAGE_SIZE},
};
use soroban_sdk::{contract, contractimpl, panic_with_error, Address, BytesN, Env, Vec};
use susu_types::GroupConfig;

#[contract]
pub struct SusuFactory;

#[contractimpl]
impl SusuFactory {
    /// Runs once, at deployment. `group_wasm_hash` is the hash of the
    /// `susu-group` code uploaded to the network beforehand.
    pub fn __constructor(env: Env, admin: Address, group_wasm_hash: BytesN<32>) {
        storage::set_admin(&env, &admin);
        storage::set_group_wasm_hash(&env, &group_wasm_hash);
        storage::set_paused(&env, false);
        storage::extend_instance(&env);
    }
}

#[contractimpl]
impl SusuFactoryInterface for SusuFactory {
    fn create_group(env: Env, initiator: Address, config: GroupConfig) -> Address {
        let group = registry::create_group(&env, &initiator, &config);
        storage::extend_instance(&env);
        group
    }

    fn set_group_wasm_hash(env: Env, wasm_hash: BytesN<32>) {
        admin::set_group_wasm_hash(&env, &wasm_hash);
        storage::extend_instance(&env);
    }

    fn pause(env: Env) {
        admin::set_paused(&env, true);
        storage::extend_instance(&env);
    }

    fn unpause(env: Env) {
        admin::set_paused(&env, false);
        storage::extend_instance(&env);
    }

    fn propose_admin(env: Env, new_admin: Address) {
        admin::propose_admin(&env, &new_admin);
        storage::extend_instance(&env);
    }

    fn accept_admin(env: Env) {
        admin::accept_admin(&env);
        storage::extend_instance(&env);
    }

    fn admin(env: Env) -> Address {
        storage::admin(&env)
    }

    fn pending_admin(env: Env) -> Option<Address> {
        storage::pending_admin(&env)
    }

    fn group_wasm_hash(env: Env) -> BytesN<32> {
        storage::group_wasm_hash(&env)
    }

    fn is_paused(env: Env) -> bool {
        storage::is_paused(&env)
    }

    fn is_group(env: Env, group: Address) -> bool {
        storage::group(&env, &group).is_some()
    }

    fn group(env: Env, group: Address) -> GroupRecord {
        storage::group(&env, &group)
            .unwrap_or_else(|| panic_with_error!(&env, FactoryError::GroupNotFound))
    }

    fn initiator_group_count(env: Env, initiator: Address) -> u32 {
        storage::initiator_group_count(&env, &initiator)
    }

    fn initiator_groups(env: Env, initiator: Address, start: u32, limit: u32) -> Vec<Address> {
        if limit == 0 || limit > MAX_PAGE_SIZE {
            panic_with_error!(&env, FactoryError::InvalidPageSize);
        }
        let end = storage::initiator_group_count(&env, &initiator).min(start.saturating_add(limit));
        let mut page = Vec::new(&env);
        for index in start..end {
            if let Some(group) = storage::initiator_group(&env, &initiator, index) {
                page.push_back(group);
            }
        }
        page
    }
}
