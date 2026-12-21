//! Tests for the factory contract.
//!
//! - `errors`, `events`, `access`, `storage`, `constructor`, `reads`, `deploy`:
//!   the public interface, error codes, event shapes and building blocks.
//! - `admin`: the admin role, including that nobody else can use it.
//! - `create_group`, `lifecycle`: deploying real circles and running one end
//!   to end. These upload the built group contract, so build it first:
//!   `cargo build -p susu-group --release --target wasm32v1-none`.

mod fixtures;

mod access;
mod admin;
mod constructor;
mod create_group;
mod deploy;
mod errors;
mod events;
mod lifecycle;
mod reads;
mod storage;
