use crate::types::GroupRecord;
use soroban_sdk::{Address, BytesN, Env, Vec};
use susu_types::GroupConfig;

/// The public interface of the factory.
///
/// This trait is the single source of truth for what the contract can do.
/// The TypeScript client used by the webapp and backend is generated from the
/// built contract, which implements exactly these functions plus the
/// constructor (`__constructor(admin, group_wasm_hash)`), defined on
/// `SusuFactory` itself.
pub trait SusuFactoryInterface {
    // ----- Circles -----

    /// Deploys a new circle with `config`, with `initiator` as its creator and
    /// first member, and registers it. Returns the circle's contract address.
    /// Fails with `Paused` while creation is paused.
    fn create_group(env: Env, initiator: Address, config: GroupConfig) -> Address;

    // ----- Admin -----

    /// Sets the group contract code used for circles created from now on.
    fn set_group_wasm_hash(env: Env, wasm_hash: BytesN<32>);

    /// Stops new circles from being created. Existing circles keep running.
    fn pause(env: Env);

    /// Allows creating circles again.
    fn unpause(env: Env);

    /// Proposes handing the admin role to `new_admin`, who must accept.
    fn propose_admin(env: Env, new_admin: Address);

    /// Accepts a proposed admin transfer. Signed by the proposed admin.
    fn accept_admin(env: Env);

    // ----- Reads -----

    fn admin(env: Env) -> Address;

    fn pending_admin(env: Env) -> Option<Address>;

    fn group_wasm_hash(env: Env) -> BytesN<32>;

    fn is_paused(env: Env) -> bool;

    /// Whether `group` is a circle created by this factory.
    fn is_group(env: Env, group: Address) -> bool;

    /// The registry entry for `group`. Fails with `GroupNotFound` otherwise.
    fn group(env: Env, group: Address) -> GroupRecord;

    /// How many circles `initiator` has created.
    fn initiator_group_count(env: Env, initiator: Address) -> u32;

    /// Up to `limit` of `initiator`'s circles, oldest first, starting at
    /// position `start`. `limit` must be 1 to `MAX_PAGE_SIZE`.
    fn initiator_groups(env: Env, initiator: Address, start: u32, limit: u32) -> Vec<Address>;
}
