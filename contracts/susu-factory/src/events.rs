//! Every event the factory publishes.
//!
//! Each event's first topic is its name in snake_case (for example
//! `group_created`), followed by any fields marked `#[topic]`. The other
//! fields make up the event data, as a map keyed by field name. The backend
//! indexer finds new circles through `group_created`, so changing these
//! shapes is a breaking change.

use soroban_sdk::{contractevent, Address, BytesN};
use susu_types::GroupConfig;

/// A new circle was deployed.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct GroupCreated {
    #[topic]
    pub initiator: Address,
    #[topic]
    pub group: Address,
    pub config: GroupConfig,
}

/// New circles will use different group contract code. Existing circles are
/// not affected: group contracts can't be upgraded.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct GroupWasmUpdated {
    pub wasm_hash: BytesN<32>,
}

/// Creating circles was paused or resumed.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PauseChanged {
    pub paused: bool,
}

/// The admin proposed handing the role to `new_admin`.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AdminProposed {
    #[topic]
    pub current_admin: Address,
    pub new_admin: Address,
}

/// `new_admin` accepted the role.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AdminTransferred {
    #[topic]
    pub previous_admin: Address,
    pub new_admin: Address,
}
