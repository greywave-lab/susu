//! Storage keys and typed accessors.
//!
//! The rest of the contract reads and writes state only through these
//! functions, so the storage layout and TTL handling live in one place.
//!
//! Layout:
//! - Instance storage (small, read on every call): factory, initiator, config,
//!   state, and the member list. The list is capped at
//!   `susu_types::MAX_MEMBERS`, so it stays small.
//! - Persistent storage (one entry per key): each member's standing, each
//!   cycle, each (cycle, member) contribution, and each invite to an
//!   invite-only circle.

use crate::types::{CycleState, GroupState, MemberState};
use soroban_sdk::{contracttype, Address, Env, Vec};
use susu_types::{ttl, GroupConfig};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    // Instance storage
    /// The factory contract that deployed this circle.
    Factory,
    /// The address that created the circle.
    Initiator,
    /// The circle's `GroupConfig`.
    Config,
    /// The circle's `GroupState`.
    State,
    /// Members in rotation order.
    Members,

    // Persistent storage
    /// A member's `MemberState`.
    Member(Address),
    /// A cycle's `CycleState`, by cycle number.
    Cycle(u32),
    /// Whether a member has paid for a cycle: (cycle number, member).
    Contribution(u32, Address),
    /// Whether an address is invited to join an invite-only circle.
    Invited(Address),
}

/// Extends the contract instance's TTL. Call once per state-changing entry point.
pub fn extend_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(ttl::THRESHOLD, ttl::EXTEND_TO);
}

// ----- Instance storage -----

pub fn set_factory(env: &Env, factory: &Address) {
    env.storage().instance().set(&DataKey::Factory, factory);
}

pub fn factory(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Factory).unwrap()
}

pub fn set_initiator(env: &Env, initiator: &Address) {
    env.storage().instance().set(&DataKey::Initiator, initiator);
}

pub fn initiator(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Initiator).unwrap()
}

pub fn set_config(env: &Env, config: &GroupConfig) {
    env.storage().instance().set(&DataKey::Config, config);
}

pub fn config(env: &Env) -> GroupConfig {
    env.storage().instance().get(&DataKey::Config).unwrap()
}

pub fn set_state(env: &Env, state: &GroupState) {
    env.storage().instance().set(&DataKey::State, state);
}

pub fn state(env: &Env) -> GroupState {
    env.storage().instance().get(&DataKey::State).unwrap()
}

pub fn set_members(env: &Env, members: &Vec<Address>) {
    env.storage().instance().set(&DataKey::Members, members);
}

pub fn members(env: &Env) -> Vec<Address> {
    env.storage()
        .instance()
        .get(&DataKey::Members)
        .unwrap_or_else(|| Vec::new(env))
}

// ----- Persistent storage -----

pub fn set_member(env: &Env, member: &Address, state: &MemberState) {
    set_persistent(env, &DataKey::Member(member.clone()), state);
}

pub fn member(env: &Env, member: &Address) -> Option<MemberState> {
    get_persistent(env, &DataKey::Member(member.clone()))
}

pub fn remove_member(env: &Env, member: &Address) {
    env.storage()
        .persistent()
        .remove(&DataKey::Member(member.clone()));
}

pub fn set_cycle(env: &Env, cycle: &CycleState) {
    set_persistent(env, &DataKey::Cycle(cycle.number), cycle);
}

pub fn cycle(env: &Env, number: u32) -> Option<CycleState> {
    get_persistent(env, &DataKey::Cycle(number))
}

pub fn set_contributed(env: &Env, cycle: u32, member: &Address) {
    set_persistent(env, &DataKey::Contribution(cycle, member.clone()), &true);
}

pub fn has_contributed(env: &Env, cycle: u32, member: &Address) -> bool {
    get_persistent(env, &DataKey::Contribution(cycle, member.clone())).unwrap_or(false)
}

pub fn set_invited(env: &Env, member: &Address) {
    set_persistent(env, &DataKey::Invited(member.clone()), &true);
}

pub fn remove_invited(env: &Env, member: &Address) {
    env.storage()
        .persistent()
        .remove(&DataKey::Invited(member.clone()));
}

pub fn is_invited(env: &Env, member: &Address) -> bool {
    get_persistent(env, &DataKey::Invited(member.clone())).unwrap_or(false)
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
