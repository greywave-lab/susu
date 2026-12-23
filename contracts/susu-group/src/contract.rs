use crate::{
    errors::GroupError,
    interface::SusuGroupInterface,
    membership, rotation, storage,
    types::{CycleState, GroupState, GroupStatus, MemberState},
};
use soroban_sdk::{contract, contractimpl, panic_with_error, Address, Env, Vec};
use susu_types::GroupConfig;

#[contract]
pub struct SusuGroup;

#[contractimpl]
impl SusuGroup {
    /// Runs once, when the factory deploys the circle.
    ///
    /// The factory must authorize the deployment, so nobody can deploy a
    /// circle that claims to come from a factory it doesn't. Validates
    /// `config` against the current ledger time, stores the circle, and
    /// enrolls the initiator as the first member, locking their stake in the
    /// same transaction. The initiator never needs an invite.
    pub fn __constructor(env: Env, factory: Address, initiator: Address, config: GroupConfig) {
        if !config.is_valid(env.ledger().timestamp()) {
            panic_with_error!(&env, GroupError::InvalidConfig);
        }
        factory.require_auth();
        initiator.require_auth();

        storage::set_factory(&env, &factory);
        storage::set_initiator(&env, &initiator);
        storage::set_config(&env, &config);
        storage::set_members(&env, &Vec::new(&env));
        storage::set_state(
            &env,
            &GroupState {
                status: GroupStatus::Forming,
                current_cycle: 0,
                member_count: 0,
                started_at: 0,
            },
        );
        membership::enroll(&env, &initiator);
        storage::extend_instance(&env);
    }
}

#[contractimpl]
impl SusuGroupInterface for SusuGroup {
    fn join(env: Env, member: Address) {
        membership::join(&env, &member);
        storage::extend_instance(&env);
    }

    fn leave(env: Env, member: Address) {
        membership::leave(&env, &member);
        storage::extend_instance(&env);
    }

    fn start(env: Env) {
        membership::start(&env);
        storage::extend_instance(&env);
    }

    fn invite(env: Env, members: Vec<Address>) {
        membership::invite(&env, &members);
        storage::extend_instance(&env);
    }

    fn revoke_invite(env: Env, member: Address) {
        membership::revoke_invite(&env, &member);
        storage::extend_instance(&env);
    }

    fn contribute(env: Env, member: Address) {
        rotation::contribute(&env, &member);
        storage::extend_instance(&env);
    }

    fn advance(env: Env) {
        rotation::advance(&env);
        storage::extend_instance(&env);
    }

    fn config(env: Env) -> GroupConfig {
        storage::config(&env)
    }

    fn state(env: Env) -> GroupState {
        storage::state(&env)
    }

    fn factory(env: Env) -> Address {
        storage::factory(&env)
    }

    fn initiator(env: Env) -> Address {
        storage::initiator(&env)
    }

    fn members(env: Env) -> Vec<Address> {
        storage::members(&env)
    }

    fn member(env: Env, member: Address) -> MemberState {
        storage::member(&env, &member)
            .unwrap_or_else(|| panic_with_error!(&env, GroupError::NotMember))
    }

    fn cycle(env: Env, number: u32) -> CycleState {
        storage::cycle(&env, number)
            .unwrap_or_else(|| panic_with_error!(&env, GroupError::CycleNotFound))
    }

    fn has_contributed(env: Env, cycle: u32, member: Address) -> bool {
        storage::has_contributed(&env, cycle, &member)
    }

    fn is_invited(env: Env, member: Address) -> bool {
        storage::is_invited(&env, &member)
    }
}
