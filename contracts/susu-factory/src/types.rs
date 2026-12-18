use soroban_sdk::{contracttype, Address};

/// Most entries a paginated read returns at once.
pub const MAX_PAGE_SIZE: u32 = 50;

/// The factory's registry entry for one circle.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct GroupRecord {
    /// The circle's contract address.
    pub group: Address,
    /// The address that created it.
    pub initiator: Address,
    /// Ledger timestamp when it was created.
    pub created_at: u64,
}
