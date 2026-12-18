#![no_std]
// `env.events().publish` is deprecated in soroban-sdk 23. This crate is replaced by
// the susu-factory and susu-group crates (using #[contractevent]) in
// feat/contracts-workspace-scaffold, so the old API is allowed here until then.
#![allow(deprecated)]

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, panic_with_error, symbol_short, token,
    Address, Env, Map, Vec,
};

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    InvalidParams = 1,
    GroupNotFound = 2,
    MembershipNotFound = 3,
    GroupNotForming = 4,
    GroupFull = 5,
    AlreadyMember = 6,
    NotMember = 7,
    GroupNotActive = 8,
    AlreadyContributed = 9,
    CycleNotReady = 10,
    GroupCompleted = 11,
    CannotLeaveAfterContribution = 12,
}

// ---------------------------------------------------------------------------
// Storage types
// ---------------------------------------------------------------------------

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum GroupStatus {
    Forming,
    Active,
    Completed,
}

#[contracttype]
#[derive(Clone)]
pub struct Group {
    pub id: u64,
    pub creator: Address,
    pub contribution_amount: i128,
    pub contribution_asset: Address,
    pub cycle_length_secs: u64,
    pub max_members: u32,
    pub members: Vec<Address>,
    pub payout_order: Vec<Address>,
    pub current_cycle: u32,
    pub created_at: u64,
    pub status: GroupStatus,
}

#[contracttype]
#[derive(Clone)]
pub struct Membership {
    pub group_id: u64,
    pub member: Address,
    pub joined_at: u64,
    pub stake_locked: i128,
    pub has_been_paid: bool,
    pub contributions: Map<u32, bool>,
    pub penalty_count: u32,
}

#[contracttype]
#[derive(Clone)]
pub struct CycleState {
    pub group_id: u64,
    pub cycle_number: u32,
    pub contributions_received: u32,
    pub payout_recipient: Address,
    pub payout_released: bool,
    pub deadline: u64,
}

#[contracttype]
enum DataKey {
    NextGroupId,
    Group(u64),
    Membership(u64, Address),
    Cycle(u64, u32),
}

// Persistent-storage TTL bump constants (ledgers, roughly ~5s each on
// Stellar). Chosen generously for a hackathon-length demo; production use
// would tune these against expected contract lifetime.
const LEDGER_THRESHOLD: u32 = 17280; // ~1 day
const LEDGER_BUMP: u32 = 120960; // ~7 days

// ---------------------------------------------------------------------------
// Public trait — single source of truth for the contract's interface.
// Both the frontend and the backend/indexer should generate their client
// calls from this trait rather than hand-coding calls against the
// implementation directly.
// ---------------------------------------------------------------------------

pub trait SusuContract {
    fn create_group(
        env: Env,
        creator: Address,
        contribution_amount: i128,
        contribution_asset: Address,
        cycle_length_secs: u64,
        max_members: u32,
    ) -> u64;
    fn join_group(env: Env, member: Address, group_id: u64);
    fn contribute(env: Env, member: Address, group_id: u64);
    fn advance_cycle(env: Env, group_id: u64);
    fn leave_group(env: Env, member: Address, group_id: u64);
    fn get_group(env: Env, group_id: u64) -> Group;
    fn get_membership(env: Env, group_id: u64, member: Address) -> Membership;
}

#[contract]
pub struct SusuContractImpl;

#[contractimpl]
impl SusuContract for SusuContractImpl {
    fn create_group(
        env: Env,
        creator: Address,
        contribution_amount: i128,
        contribution_asset: Address,
        cycle_length_secs: u64,
        max_members: u32,
    ) -> u64 {
        creator.require_auth();

        if contribution_amount <= 0 || cycle_length_secs == 0 || max_members < 2 {
            panic_with_error!(&env, Error::InvalidParams);
        }

        let group_id: u64 = env
            .storage()
            .instance()
            .get(&DataKey::NextGroupId)
            .unwrap_or(0);
        env.storage()
            .instance()
            .set(&DataKey::NextGroupId, &(group_id + 1));

        let group = Group {
            id: group_id,
            creator,
            contribution_amount,
            contribution_asset,
            cycle_length_secs,
            max_members,
            members: Vec::new(&env),
            payout_order: Vec::new(&env),
            current_cycle: 0,
            created_at: env.ledger().timestamp(),
            status: GroupStatus::Forming,
        };

        set_group(&env, &group);

        env.events().publish(
            (symbol_short!("group"), symbol_short!("created")),
            (
                group_id,
                group.creator.clone(),
                group.contribution_amount,
                group.contribution_asset.clone(),
                group.cycle_length_secs,
                group.max_members,
            ),
        );

        group_id
    }

    fn join_group(env: Env, member: Address, group_id: u64) {
        member.require_auth();

        let mut group = get_group_or_panic(&env, group_id);

        if group.status != GroupStatus::Forming {
            panic_with_error!(&env, Error::GroupNotForming);
        }
        if group.members.contains(&member) {
            panic_with_error!(&env, Error::AlreadyMember);
        }
        if group.members.len() >= group.max_members {
            panic_with_error!(&env, Error::GroupFull);
        }

        // Position-based stake sizing: before a member's own payout, a
        // smaller flat stake (one contribution) is enough since the member
        // is already motivated to keep paying in order to receive their
        // turn.
        let initial_stake = group.contribution_amount;
        transfer_in(&env, &group.contribution_asset, &member, initial_stake);

        let membership = Membership {
            group_id,
            member: member.clone(),
            joined_at: env.ledger().timestamp(),
            stake_locked: initial_stake,
            has_been_paid: false,
            contributions: Map::new(&env),
            penalty_count: 0,
        };
        set_membership(&env, &membership);

        group.members.push_back(member.clone());
        group.payout_order.push_back(member.clone());
        let payout_position = group.members.len() - 1;

        if group.members.len() == group.max_members {
            group.status = GroupStatus::Active;
            group.current_cycle = 1;
            start_cycle(&env, &group, 1);
        }

        set_group(&env, &group);

        env.events().publish(
            (symbol_short!("group"), symbol_short!("joined")),
            (group_id, member, initial_stake, payout_position),
        );
    }

    fn contribute(env: Env, member: Address, group_id: u64) {
        member.require_auth();

        let group = get_group_or_panic(&env, group_id);
        if group.status != GroupStatus::Active {
            panic_with_error!(&env, Error::GroupNotActive);
        }

        let mut membership = get_membership_or_panic(&env, group_id, &member);
        let cycle_number = group.current_cycle;

        if membership.contributions.get(cycle_number).unwrap_or(false) {
            panic_with_error!(&env, Error::AlreadyContributed);
        }

        transfer_in(
            &env,
            &group.contribution_asset,
            &member,
            group.contribution_amount,
        );

        membership.contributions.set(cycle_number, true);
        set_membership(&env, &membership);

        let mut cycle = get_cycle_or_panic(&env, group_id, cycle_number);
        cycle.contributions_received += 1;
        set_cycle(&env, &cycle);

        env.events().publish(
            (symbol_short!("group"), symbol_short!("contrib")),
            (group_id, member, cycle_number),
        );
    }

    fn advance_cycle(env: Env, group_id: u64) {
        let mut group = get_group_or_panic(&env, group_id);
        if group.status != GroupStatus::Active {
            panic_with_error!(&env, Error::GroupNotActive);
        }

        let cycle_number = group.current_cycle;
        let mut cycle = get_cycle_or_panic(&env, group_id, cycle_number);

        let now = env.ledger().timestamp();
        let all_contributed = cycle.contributions_received == group.members.len();
        let deadline_passed = now >= cycle.deadline;

        if !all_contributed && !deadline_passed {
            panic_with_error!(&env, Error::CycleNotReady);
        }

        // Slash anyone who did not contribute this cycle. Simpler rule,
        // per spec: no partial-cover complexity — the cycle still
        // advances and the recipient only receives what was actually
        // contributed.
        for member in group.members.iter() {
            let mut membership = get_membership_or_panic(&env, group_id, &member);
            let paid = membership.contributions.get(cycle_number).unwrap_or(false);
            if !paid {
                membership.stake_locked = 0;
                membership.penalty_count += 1;
                set_membership(&env, &membership);

                env.events().publish(
                    (symbol_short!("group"), symbol_short!("penalty")),
                    (group_id, member.clone(), cycle_number),
                );
            }
        }

        let pot = (cycle.contributions_received as i128) * group.contribution_amount;

        let recipient = cycle.payout_recipient.clone();
        let mut recipient_membership = get_membership_or_panic(&env, group_id, &recipient);

        // Position-based stake re-lock: set the recipient's stake to
        // exactly their remaining owed contributions, topping it up (from
        // this cycle's pot) if that's more than what they already have
        // locked, or refunding the excess if it's less — the last
        // recipient in rotation has no more obligations left, so their
        // entire stake releases back to them. This is what actually
        // discourages early recipients from walking away once they've
        // been paid.
        let remaining_cycles_after_payout = (group.max_members - cycle_number) as i128;
        let required_stake = remaining_cycles_after_payout * group.contribution_amount;
        let current_stake = recipient_membership.stake_locked;
        let (top_up, stake_refund) = if required_stake >= current_stake {
            ((required_stake - current_stake).min(pot), 0)
        } else {
            (0, current_stake - required_stake)
        };
        let payout_amount = pot - top_up + stake_refund;

        recipient_membership.stake_locked = current_stake + top_up - stake_refund;
        recipient_membership.has_been_paid = true;
        set_membership(&env, &recipient_membership);

        if payout_amount > 0 {
            transfer_out(&env, &group.contribution_asset, &recipient, payout_amount);
        }

        cycle.payout_released = true;
        set_cycle(&env, &cycle);

        env.events().publish(
            (symbol_short!("group"), symbol_short!("payout")),
            (group_id, cycle_number, recipient, payout_amount),
        );

        let next_cycle_number = cycle_number + 1;
        if next_cycle_number > group.max_members {
            group.status = GroupStatus::Completed;
        } else {
            group.current_cycle = next_cycle_number;
            start_cycle(&env, &group, next_cycle_number);
        }
        set_group(&env, &group);
    }

    fn leave_group(env: Env, member: Address, group_id: u64) {
        member.require_auth();

        let mut group = get_group_or_panic(&env, group_id);
        if group.status != GroupStatus::Forming {
            panic_with_error!(&env, Error::CannotLeaveAfterContribution);
        }

        let idx = group
            .members
            .first_index_of(&member)
            .unwrap_or_else(|| panic_with_error!(&env, Error::NotMember));

        let membership = get_membership_or_panic(&env, group_id, &member);
        if membership.stake_locked > 0 {
            transfer_out(
                &env,
                &group.contribution_asset,
                &member,
                membership.stake_locked,
            );
        }

        group.members.remove(idx);
        let payout_idx = group.payout_order.first_index_of(&member).unwrap();
        group.payout_order.remove(payout_idx);
        set_group(&env, &group);

        env.storage()
            .persistent()
            .remove(&DataKey::Membership(group_id, member.clone()));

        env.events().publish(
            (symbol_short!("group"), symbol_short!("left")),
            (group_id, member),
        );
    }

    fn get_group(env: Env, group_id: u64) -> Group {
        get_group_or_panic(&env, group_id)
    }

    fn get_membership(env: Env, group_id: u64, member: Address) -> Membership {
        get_membership_or_panic(&env, group_id, &member)
    }
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

fn start_cycle(env: &Env, group: &Group, cycle_number: u32) {
    let recipient = group.payout_order.get(cycle_number - 1).unwrap();
    let cycle = CycleState {
        group_id: group.id,
        cycle_number,
        contributions_received: 0,
        payout_recipient: recipient,
        payout_released: false,
        deadline: env.ledger().timestamp() + group.cycle_length_secs,
    };
    set_cycle(env, &cycle);
}

fn transfer_in(env: &Env, asset: &Address, from: &Address, amount: i128) {
    let client = token::Client::new(env, asset);
    client.transfer(from, env.current_contract_address(), &amount);
}

fn transfer_out(env: &Env, asset: &Address, to: &Address, amount: i128) {
    let client = token::Client::new(env, asset);
    client.transfer(&env.current_contract_address(), to, &amount);
}

fn set_group(env: &Env, group: &Group) {
    let key = DataKey::Group(group.id);
    env.storage().persistent().set(&key, group);
    env.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_THRESHOLD, LEDGER_BUMP);
}

fn get_group_or_panic(env: &Env, group_id: u64) -> Group {
    env.storage()
        .persistent()
        .get(&DataKey::Group(group_id))
        .unwrap_or_else(|| panic_with_error!(env, Error::GroupNotFound))
}

fn set_membership(env: &Env, membership: &Membership) {
    let key = DataKey::Membership(membership.group_id, membership.member.clone());
    env.storage().persistent().set(&key, membership);
    env.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_THRESHOLD, LEDGER_BUMP);
}

fn get_membership_or_panic(env: &Env, group_id: u64, member: &Address) -> Membership {
    env.storage()
        .persistent()
        .get(&DataKey::Membership(group_id, member.clone()))
        .unwrap_or_else(|| panic_with_error!(env, Error::MembershipNotFound))
}

fn set_cycle(env: &Env, cycle: &CycleState) {
    let key = DataKey::Cycle(cycle.group_id, cycle.cycle_number);
    env.storage().persistent().set(&key, cycle);
    env.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_THRESHOLD, LEDGER_BUMP);
}

fn get_cycle_or_panic(env: &Env, group_id: u64, cycle_number: u32) -> CycleState {
    env.storage()
        .persistent()
        .get(&DataKey::Cycle(group_id, cycle_number))
        .unwrap_or_else(|| panic_with_error!(env, Error::GroupNotFound))
}

#[cfg(test)]
mod test;
