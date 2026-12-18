//! Tests for the group contract.
//!
//! - `errors`, `events`, `access`, `storage`, `constructor`: the public
//!   interface, error codes, event shapes and storage layout.
//! - `membership`, `rotation`: joining, leaving, starting, contributing,
//!   settling, slashing and completion.
//! - `lifecycle`: end-to-end scenarios: early starts, exact event data, and
//!   stakes after defaults.

mod fixtures;

mod access;
mod constructor;
mod errors;
mod events;
mod lifecycle;
mod membership;
mod rotation;
mod storage;
