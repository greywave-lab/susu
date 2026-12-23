//! Types and constants shared by the `susu-factory` and `susu-group` contracts.
//!
//! This is a plain library crate, not a contract. It holds only what crosses
//! the boundary between the two contracts, so neither has to depend on the
//! other's internals.
#![no_std]

pub mod config;
pub mod ttl;

pub use config::{
    GroupConfig, MAX_CYCLE_DURATION, MAX_FIRST_DUE_DELAY, MAX_MEMBERS, MIN_CYCLE_DURATION,
    MIN_MEMBERS,
};

#[cfg(test)]
mod test;
