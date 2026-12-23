use soroban_sdk::contracterror;

/// Errors the group contract can return.
///
/// The numeric codes are part of the public interface: the backend and the
/// webapp map them to messages, so existing codes must never change. Add new
/// errors at the end.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum GroupError {
    /// The configuration passed at creation breaks a limit in `susu_types::config`.
    InvalidConfig = 1,
    /// The action is only allowed while the circle is still forming.
    NotForming = 2,
    /// The address is already a member.
    AlreadyMember = 3,
    /// The address is not a member.
    NotMember = 4,
    /// The circle cannot start with fewer than the minimum number of members.
    NotEnoughMembers = 5,
    /// The action is only allowed while the circle is active.
    NotActive = 6,
    /// The member already paid for the current cycle.
    AlreadyContributed = 7,
    /// The cycle can't be settled yet: someone hasn't paid and the deadline
    /// hasn't passed.
    CycleNotReady = 8,
    /// No cycle with that number exists yet.
    CycleNotFound = 9,
    /// The circle is invite-only and the address hasn't been invited.
    NotInvited = 10,
    /// Invites are only for invite-only circles.
    NotInviteOnly = 11,
    /// More addresses than `membership::MAX_INVITES_PER_CALL` in one `invite` call.
    TooManyInvites = 12,
}
