//! Roles and authorization checks.
//!
//! Both roles are held by a single address, read from storage, so entry
//! points don't take the caller as an argument.

use crate::{errors::FactoryError, storage};
use soroban_sdk::{panic_with_error, Address, Env};

/// Who may do what in the factory.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Role {
    /// Can change the group contract code used for new circles, pause or
    /// resume creating circles, and propose a new admin. Has no power over
    /// existing circles or their funds.
    Admin,
    /// The proposed next admin, who must accept to take over.
    PendingAdmin,
}

/// Whether `who` holds `role`. Read-only: checks no signatures.
pub fn has_role(env: &Env, who: &Address, role: Role) -> bool {
    match role {
        Role::Admin => storage::admin(env) == *who,
        Role::PendingAdmin => storage::pending_admin(env).as_ref() == Some(who),
    }
}

/// Requires the admin's signature and returns the admin.
pub fn require_admin(env: &Env) -> Address {
    let admin = storage::admin(env);
    admin.require_auth();
    admin
}

/// Requires the pending admin's signature and returns them.
pub fn require_pending_admin(env: &Env) -> Address {
    let pending = storage::pending_admin(env)
        .unwrap_or_else(|| panic_with_error!(env, FactoryError::NoPendingAdmin));
    pending.require_auth();
    pending
}
