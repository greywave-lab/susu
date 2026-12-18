//! Tests for the group contract.
//!
//! - `errors`, `events`, `access`, `storage`, `constructor`: pass now. They
//!   lock in the public interface, error codes and event shapes.
//! - `membership`, `rotation`: the behaviour spec for
//!   `feat/group-contract-core`. They are `#[ignore]`d until it lands. Run
//!   them with `cargo test -p susu-group -- --ignored` to see them fail.

mod fixtures;

mod access;
mod constructor;
mod errors;
mod events;
mod membership;
mod rotation;
mod storage;
