//! Joining, leaving and starting a circle (while it is forming).

use crate::{
    access,
    errors::GroupError,
    events::{MemberJoined, MemberLeft},
    rotation, storage, token,
    types::{GroupStatus, MemberState},
};
use soroban_sdk::{panic_with_error, Address, Env};
use susu_types::MIN_MEMBERS;

/// Adds `member` to the end of the rotation and locks their stake.
/// Callers check the circle is forming and that `member` has signed.
pub fn enroll(env: &Env, member: &Address) {
    if storage::member(env, member).is_some() {
        panic_with_error!(env, GroupError::AlreadyMember);
    }

    let config = storage::config(env);
    let stake = config.contribution_amount;
    token::pull(env, &config.token, member, stake);

    let mut members = storage::members(env);
    let position = members.len();
    members.push_back(member.clone());
    storage::set_members(env, &members);
    storage::set_member(
        env,
        member,
        &MemberState {
            position,
            stake,
            paid_out: false,
            missed_count: 0,
        },
    );

    let mut state = storage::state(env);
    state.member_count = members.len();
    storage::set_state(env, &state);

    MemberJoined {
        member: member.clone(),
        position,
        stake,
    }
    .publish(env);
}

/// `join`: a new member signs up. The circle starts when it is full.
pub fn join(env: &Env, member: &Address) {
    member.require_auth();
    require_forming(env);

    enroll(env, member);

    if storage::state(env).member_count == storage::config(env).max_members {
        rotation::begin(env);
    }
}

/// `leave`: a member leaves before the start and gets their stake back.
pub fn leave(env: &Env, member: &Address) {
    access::require_member(env, member);
    require_forming(env);

    let config = storage::config(env);
    let state = storage::member(env, member).unwrap();
    token::push(env, &config.token, member, state.stake);

    // Close the gap: everyone after the leaver moves up one position.
    let mut members = storage::members(env);
    members.remove(state.position);
    for position in state.position..members.len() {
        let address = members.get_unchecked(position);
        let mut later = storage::member(env, &address).unwrap();
        later.position = position;
        storage::set_member(env, &address, &later);
    }
    storage::set_members(env, &members);
    storage::remove_member(env, member);

    let mut group = storage::state(env);
    group.member_count = members.len();
    storage::set_state(env, &group);

    MemberLeft {
        member: member.clone(),
        refund: state.stake,
    }
    .publish(env);
}

/// `start`: the initiator starts the circle early with the members it has.
pub fn start(env: &Env) {
    access::require_initiator(env);
    require_forming(env);

    if storage::state(env).member_count < MIN_MEMBERS {
        panic_with_error!(env, GroupError::NotEnoughMembers);
    }
    rotation::begin(env);
}

fn require_forming(env: &Env) {
    if storage::state(env).status != GroupStatus::Forming {
        panic_with_error!(env, GroupError::NotForming);
    }
}
