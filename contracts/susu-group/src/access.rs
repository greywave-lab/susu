//! Roles and authorization checks.
//!
//! Roles held by a single address (the factory and the initiator) are read
//! from storage, so entry points don't take the caller as an argument for
//! them. The member role is held by many addresses, so member entry points
//! take the member's address and check it here.

use crate::{errors::GroupError, storage};
use soroban_sdk::{panic_with_error, Address, Env};

/// Who may do what in a circle.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Role {
    /// The factory contract that deployed the circle.
    Factory,
    /// The address that created the circle. Can start it early, once it has
    /// at least `susu_types::MIN_MEMBERS` members (anyone can once the first
    /// due date has passed), and invites members to an invite-only circle.
    Initiator,
    /// A member of the circle. Can contribute and, before the start, leave.
    Member,
}

/// Whether `who` holds `role`. Read-only: checks no signatures.
pub fn has_role(env: &Env, who: &Address, role: Role) -> bool {
    match role {
        Role::Factory => storage::factory(env) == *who,
        Role::Initiator => storage::initiator(env) == *who,
        Role::Member => storage::member(env, who).is_some(),
    }
}

/// Requires the initiator's signature.
pub fn require_initiator(env: &Env) -> Address {
    let initiator = storage::initiator(env);
    initiator.require_auth();
    initiator
}

/// Requires `who` to have signed and to be a member.
pub fn require_member(env: &Env, who: &Address) {
    who.require_auth();
    if !has_role(env, who, Role::Member) {
        panic_with_error!(env, GroupError::NotMember);
    }
}
