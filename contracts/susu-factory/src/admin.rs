//! Admin actions. None of them can touch existing circles or their funds.

use crate::{
    access,
    errors::FactoryError,
    events::{AdminProposed, AdminTransferred, GroupWasmUpdated, PauseChanged},
    storage,
};
use soroban_sdk::{panic_with_error, Address, BytesN, Env};

/// Sets the group code used for circles created from now on.
pub fn set_group_wasm_hash(env: &Env, wasm_hash: &BytesN<32>) {
    access::require_admin(env);
    storage::set_group_wasm_hash(env, wasm_hash);
    GroupWasmUpdated {
        wasm_hash: wasm_hash.clone(),
    }
    .publish(env);
}

/// Pauses or resumes creating circles. Fails if already in that state.
pub fn set_paused(env: &Env, paused: bool) {
    access::require_admin(env);
    if storage::is_paused(env) == paused {
        let error = if paused {
            FactoryError::Paused
        } else {
            FactoryError::NotPaused
        };
        panic_with_error!(env, error);
    }
    storage::set_paused(env, paused);
    PauseChanged { paused }.publish(env);
}

/// Proposes `new_admin` as the next admin. Replaces any earlier proposal.
pub fn propose_admin(env: &Env, new_admin: &Address) {
    let current_admin = access::require_admin(env);
    storage::set_pending_admin(env, new_admin);
    AdminProposed {
        current_admin,
        new_admin: new_admin.clone(),
    }
    .publish(env);
}

/// Hands the admin role to the proposed admin, who must sign.
pub fn accept_admin(env: &Env) {
    let new_admin = access::require_pending_admin(env);
    let previous_admin = storage::admin(env);
    storage::set_admin(env, &new_admin);
    storage::clear_pending_admin(env);
    AdminTransferred {
        previous_admin,
        new_admin,
    }
    .publish(env);
}
