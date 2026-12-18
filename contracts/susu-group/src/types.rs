use soroban_sdk::{contracttype, Address};

/// Where a circle is in its life.
#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum GroupStatus {
    /// Accepting members. Nobody has contributed yet.
    Forming,
    /// The rotation is running.
    Active,
    /// Every member has received the pot once.
    Completed,
}

/// The circle's progress, as returned by `state`.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct GroupState {
    pub status: GroupStatus,
    /// The cycle in progress, starting at 1. Zero while forming.
    pub current_cycle: u32,
    pub member_count: u32,
    /// Ledger timestamp when the circle started. Zero while forming.
    pub started_at: u64,
}

/// One member's standing in the circle, as returned by `member`.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MemberState {
    /// Place in the payout rotation, starting at 0 (sign-up order).
    pub position: u32,
    /// Amount of the member's stake still held by the contract.
    pub stake: i128,
    /// Whether the member has already received a pot.
    pub paid_out: bool,
    /// Number of cycles the member failed to pay for.
    pub missed_count: u32,
}

/// One cycle of the rotation, as returned by `cycle`.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CycleState {
    /// Cycle number, starting at 1.
    pub number: u32,
    /// The member who receives this cycle's pot.
    pub recipient: Address,
    /// Ledger timestamp after which the cycle can be settled even if some
    /// members haven't paid.
    pub deadline: u64,
    /// Number of members who have paid for this cycle.
    pub contributions: u32,
    /// Whether the pot has been paid out.
    pub settled: bool,
    /// Amount paid to the recipient. Zero until settled.
    pub payout: i128,
}
