//! Storage keys and typed accessors.
//!
//! Layout:
//! - Instance storage: admin, pending admin, group contract code hash, and the
//!   paused flag. There is deliberately no global circle counter: a counter
//!   every `create_group` writes would make all creations wait on each other.
//! - Persistent storage: one `GroupRecord` per circle, plus a per-initiator
//!   index (a count and one entry per position), so listing an initiator's
//!   circles never loads an unbounded list.

use crate::types::GroupRecord;
use soroban_sdk::{contracttype, Address, BytesN, Env};
use susu_types::ttl;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    // Instance storage
    /// The admin address.
    Admin,
    /// An admin transfer waiting to be accepted.
    PendingAdmin,
    /// Hash of the uploaded `susu-group` code used for new circles.
    GroupWasmHash,
    /// Whether creating circles is paused.
    Paused,

    // Persistent storage
    /// A circle's `GroupRecord`, by its contract address.
    Group(Address),
    /// How many circles an initiator has created.
    InitiatorGroupCount(Address),
    /// An initiator's circle by position: (initiator, index from 0).
    InitiatorGroup(Address, u32),
}

/// Extends the contract instance's TTL. Call once per state-changing entry point.
pub fn extend_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(ttl::THRESHOLD, ttl::EXTEND_TO);
}

// ----- Instance storage -----

pub fn set_admin(env: &Env, admin: &Address) {
    env.storage().instance().set(&DataKey::Admin, admin);
}

pub fn admin(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Admin).unwrap()
}

pub fn set_pending_admin(env: &Env, admin: &Address) {
    env.storage().instance().set(&DataKey::PendingAdmin, admin);
}

pub fn pending_admin(env: &Env) -> Option<Address> {
    env.storage().instance().get(&DataKey::PendingAdmin)
}

pub fn clear_pending_admin(env: &Env) {
    env.storage().instance().remove(&DataKey::PendingAdmin);
}

pub fn set_group_wasm_hash(env: &Env, hash: &BytesN<32>) {
    env.storage().instance().set(&DataKey::GroupWasmHash, hash);
}

pub fn group_wasm_hash(env: &Env) -> BytesN<32> {
    env.storage()
        .instance()
        .get(&DataKey::GroupWasmHash)
        .unwrap()
}

pub fn set_paused(env: &Env, paused: bool) {
    env.storage().instance().set(&DataKey::Paused, &paused);
}

pub fn is_paused(env: &Env) -> bool {
    env.storage()
        .instance()
        .get(&DataKey::Paused)
        .unwrap_or(false)
}

// ----- Persistent storage -----

pub fn set_group(env: &Env, record: &GroupRecord) {
    set_persistent(env, &DataKey::Group(record.group.clone()), record);
}

pub fn group(env: &Env, group: &Address) -> Option<GroupRecord> {
    get_persistent(env, &DataKey::Group(group.clone()))
}

pub fn initiator_group_count(env: &Env, initiator: &Address) -> u32 {
    get_persistent(env, &DataKey::InitiatorGroupCount(initiator.clone())).unwrap_or(0)
}

/// Appends `group` to `initiator`'s index and returns its position.
pub fn push_initiator_group(env: &Env, initiator: &Address, group: &Address) -> u32 {
    let index = initiator_group_count(env, initiator);
    set_persistent(
        env,
        &DataKey::InitiatorGroup(initiator.clone(), index),
        group,
    );
    set_persistent(
        env,
        &DataKey::InitiatorGroupCount(initiator.clone()),
        &(index + 1),
    );
    index
}

pub fn initiator_group(env: &Env, initiator: &Address, index: u32) -> Option<Address> {
    get_persistent(env, &DataKey::InitiatorGroup(initiator.clone(), index))
}

// ----- Helpers -----

fn set_persistent<V>(env: &Env, key: &DataKey, value: &V)
where
    V: soroban_sdk::IntoVal<Env, soroban_sdk::Val>,
{
    let storage = env.storage().persistent();
    storage.set(key, value);
    storage.extend_ttl(key, ttl::THRESHOLD, ttl::EXTEND_TO);
}

fn get_persistent<V>(env: &Env, key: &DataKey) -> Option<V>
where
    V: soroban_sdk::TryFromVal<Env, soroban_sdk::Val>,
{
    let storage = env.storage().persistent();
    let value = storage.get(key);
    if value.is_some() {
        storage.extend_ttl(key, ttl::THRESHOLD, ttl::EXTEND_TO);
    }
    value
}
