//! # susu-factory
//!
//! Deploys one `susu-group` contract per savings circle and keeps a registry
//! of every circle it created. The factory never holds members' money: each
//! circle's funds live in that circle's own contract.
//!
//! Module layout:
//! - [`interface`]: the public contract interface, as a trait
//! - [`contract`]: the contract struct and its implementation of that trait
//! - [`errors`]: the contract's error codes
//! - [`types`]: data types returned by the contract
//! - [`storage`]: storage keys (`DataKey`) and typed accessors
//! - [`events`]: every event the contract publishes
//! - [`access`]: roles and authorization checks
//! - [`registry`]: creating circles and recording them
//! - [`deploy`]: deploying a circle's contract
//! - [`admin`]: admin actions
#![no_std]

pub mod access;
pub mod admin;
pub mod contract;
pub mod deploy;
pub mod errors;
pub mod events;
pub mod interface;
pub mod registry;
pub mod storage;
pub mod types;

pub use contract::{SusuFactory, SusuFactoryClient};
pub use errors::FactoryError;
pub use interface::SusuFactoryInterface;
pub use susu_types::GroupConfig;
pub use types::GroupRecord;

#[cfg(test)]
mod test;
