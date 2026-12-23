//! # susu-group
//!
//! One Susu savings circle. The `susu-factory` contract deploys one instance
//! of this contract per circle. It holds the circle's money, tracks members
//! and contributions, pays each cycle's pot to the next member in the rotation,
//! and slashes the stake of anyone who misses a payment.
//!
//! Module layout:
//! - [`interface`]: the public contract interface, as a trait
//! - [`contract`]: the contract struct and its implementation of that trait
//! - [`errors`]: the contract's error codes
//! - [`types`]: data types returned by the contract
//! - [`storage`]: storage keys (`DataKey`) and typed accessors
//! - [`events`]: every event the contract publishes
//! - [`access`]: roles and authorization checks
//! - [`membership`]: joining, leaving, inviting and starting (while forming)
//! - [`rotation`]: contributions, settling cycles, slashing and completion
//! - [`token`]: moving the circle's token in and out
#![no_std]

pub mod access;
pub mod contract;
pub mod errors;
pub mod events;
pub mod interface;
pub mod membership;
pub mod rotation;
pub mod storage;
pub mod token;
pub mod types;

pub use contract::{SusuGroup, SusuGroupClient};
pub use errors::GroupError;
pub use interface::SusuGroupInterface;
pub use susu_types::GroupConfig;
pub use types::{CycleState, GroupState, GroupStatus, MemberState};

#[cfg(test)]
mod test;
