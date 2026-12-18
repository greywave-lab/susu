//! Tests for the factory contract.
//!
//! - `errors`, `events`, `access`, `storage`, `constructor`, `reads`: pass
//!   now. They lock in the public interface, error codes and event shapes.
//! - `admin`, `create_group`: the behaviour spec for `feat/factory-contract`.
//!   They are `#[ignore]`d until it lands. `create_group` deploys the real
//!   group contract, so build it first:
//!   `cargo build -p susu-group --release --target wasm32v1-none`, then
//!   `cargo test -p susu-factory -- --ignored` to see them fail.

mod fixtures;

mod access;
mod admin;
mod constructor;
mod create_group;
mod errors;
mod events;
mod reads;
mod storage;
