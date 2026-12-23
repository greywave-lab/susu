use soroban_sdk::{contracttype, Address};

/// Fewest members a circle can have.
pub const MIN_MEMBERS: u32 = 2;

/// Most members a circle can have. Settling a cycle loops over every member,
/// so this cap keeps each settlement well inside Soroban's resource limits.
pub const MAX_MEMBERS: u32 = 12;

/// Shortest allowed cycle: one minute, so a full rotation can be demoed live.
pub const MIN_CYCLE_DURATION: u64 = 60;

/// Longest allowed cycle: 365 days.
pub const MAX_CYCLE_DURATION: u64 = 365 * 24 * 60 * 60;

/// Furthest ahead a circle's first due date can be: 365 days from creation.
pub const MAX_FIRST_DUE_DELAY: u64 = 365 * 24 * 60 * 60;

/// The rules of one savings circle, fixed when the factory creates it.
///
/// The factory checks it with [`GroupConfig::is_valid`] before deploying a
/// circle, and the group contract checks it again in its constructor, both
/// against the current ledger time. Every member locks a stake equal to
/// `contribution_amount` when they join.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct GroupConfig {
    /// Stellar Asset Contract address of the token members save in (e.g. XLM).
    pub token: Address,
    /// Amount each member pays every cycle, in the token's smallest unit.
    pub contribution_amount: i128,
    /// Length of one cycle, in seconds.
    pub cycle_duration: u64,
    /// Most members the circle accepts, which is also the most cycles it runs.
    pub max_members: u32,
    /// Ledger timestamp (seconds) when cycle 1's contributions are due, if
    /// the initiator set one. Cycle 1's deadline is this date when the circle
    /// starts before it, and from this date anyone may start a circle that
    /// isn't full yet.
    pub first_due: Option<u64>,
    /// Whether only addresses the initiator invited may join.
    pub invite_only: bool,
}

impl GroupConfig {
    /// Whether the configuration is within the limits above at ledger time
    /// `now`: a first due date must be after `now` and at most
    /// [`MAX_FIRST_DUE_DELAY`] ahead.
    pub fn is_valid(&self, now: u64) -> bool {
        (MIN_MEMBERS..=MAX_MEMBERS).contains(&self.max_members)
            && (MIN_CYCLE_DURATION..=MAX_CYCLE_DURATION).contains(&self.cycle_duration)
            && self.contribution_amount > 0
            && self
                .first_due
                .is_none_or(|due| due > now && due <= now.saturating_add(MAX_FIRST_DUE_DELAY))
    }
}
