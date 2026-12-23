//! Every event the group contract publishes.
//!
//! Each event's first topic is its name in snake_case (for example
//! `member_joined`), followed by any fields marked `#[topic]`. The other
//! fields make up the event data, as a map keyed by field name. The backend
//! indexer depends on these shapes, so changing one is a breaking change.

use soroban_sdk::{contractevent, Address};

/// A member joined the circle and locked their stake.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MemberJoined {
    #[topic]
    pub member: Address,
    /// Place in the payout rotation, starting at 0.
    pub position: u32,
    pub stake: i128,
}

/// A member left before the circle started, and their stake was refunded.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MemberLeft {
    #[topic]
    pub member: Address,
    pub refund: i128,
}

/// The circle started. Cycle 1 begins at the same time.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct GroupStarted {
    pub member_count: u32,
    pub started_at: u64,
}

/// A new cycle began.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CycleStarted {
    #[topic]
    pub cycle: u32,
    pub recipient: Address,
    pub deadline: u64,
}

/// A member paid for a cycle.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ContributionMade {
    #[topic]
    pub member: Address,
    pub cycle: u32,
    pub amount: i128,
}

/// A member missed a cycle, and part of their stake covered the gap.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct StakeSlashed {
    #[topic]
    pub member: Address,
    pub cycle: u32,
    pub amount: i128,
}

/// A cycle was settled and its pot paid out.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PayoutReleased {
    #[topic]
    pub recipient: Address,
    pub cycle: u32,
    pub amount: i128,
}

/// Every member has received the pot once.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct GroupCompleted {
    pub completed_at: u64,
}

/// The initiator invited an address to an invite-only circle.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MemberInvited {
    #[topic]
    pub member: Address,
}

/// The initiator withdrew an invite. Someone who already joined stays a member.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct InviteRevoked {
    #[topic]
    pub member: Address,
}
