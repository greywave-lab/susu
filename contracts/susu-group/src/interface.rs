use crate::types::{CycleState, GroupState, MemberState};
use soroban_sdk::{Address, Env, Vec};
use susu_types::GroupConfig;

/// The public interface of a savings circle.
///
/// This trait is the single source of truth for what the contract can do.
/// The TypeScript client used by the webapp and backend is generated from the
/// built contract, which implements exactly these functions plus the
/// constructor (`__constructor(factory, initiator, config)`), defined on
/// `SusuGroup` itself.
pub trait SusuGroupInterface {
    // ----- Membership (while forming) -----

    /// Joins the circle and locks a stake equal to one contribution. On an
    /// invite-only circle, fails with `NotInvited` unless the initiator
    /// invited `member`. The circle starts automatically when it reaches
    /// `max_members`.
    fn join(env: Env, member: Address);

    /// Leaves the circle before it starts, refunding the stake.
    fn leave(env: Env, member: Address);

    /// Starts the circle early with the members it has. Needs at least
    /// `susu_types::MIN_MEMBERS` members. Before the config's `first_due`
    /// (or when it has none) only the initiator may; from `first_due` anyone
    /// may, without signing. Cycle 1 is due on `first_due` if that is still
    /// ahead, otherwise one cycle from the start.
    fn start(env: Env);

    /// Invites addresses to an invite-only circle. Initiator only, while
    /// forming, at most `membership::MAX_INVITES_PER_CALL` per call.
    /// Already-invited addresses are skipped. Fails with `NotInviteOnly` on
    /// an open circle.
    fn invite(env: Env, members: Vec<Address>);

    /// Withdraws an invite. Initiator only, while forming. Someone who
    /// already joined stays a member.
    fn revoke_invite(env: Env, member: Address);

    // ----- Rotation (while active) -----

    /// Pays the current cycle's contribution.
    fn contribute(env: Env, member: Address);

    /// Settles the current cycle once everyone has paid or its deadline has
    /// passed. Slashes the stake of anyone who missed it to cover the gap,
    /// pays the pot to the cycle's recipient, then starts the next cycle or
    /// completes the circle. Anyone may call it.
    fn advance(env: Env);

    // ----- Reads -----

    /// The circle's rules.
    fn config(env: Env) -> GroupConfig;

    /// The circle's progress.
    fn state(env: Env) -> GroupState;

    /// The factory that deployed this circle.
    fn factory(env: Env) -> Address;

    /// The address that created this circle.
    fn initiator(env: Env) -> Address;

    /// Members in rotation order.
    fn members(env: Env) -> Vec<Address>;

    /// A member's standing. Fails with `NotMember` for non-members.
    fn member(env: Env, member: Address) -> MemberState;

    /// A cycle's details. Fails with `CycleNotFound` if it hasn't started.
    fn cycle(env: Env, number: u32) -> CycleState;

    /// Whether `member` has paid for cycle `cycle`.
    fn has_contributed(env: Env, cycle: u32, member: Address) -> bool;

    /// Whether `member` is invited to this invite-only circle.
    fn is_invited(env: Env, member: Address) -> bool;
}
