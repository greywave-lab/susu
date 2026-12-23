//! Event shapes are what the backend indexer reads, so they are locked here:
//! first topic is the event name, then `#[topic]` fields, and the data is a
//! map keyed by field name.

use super::fixtures::{assert_last_event, Setup};
use crate::events::{
    ContributionMade, CycleStarted, GroupCompleted, GroupStarted, InviteRevoked, MemberInvited,
    MemberJoined, MemberLeft, PayoutReleased, StakeSlashed,
};
use soroban_sdk::{testutils::Address as _, Address, Env, IntoVal, Map, Symbol, Val};

fn sym(env: &Env, s: &str) -> Symbol {
    Symbol::new(env, s)
}

fn val<T: IntoVal<Env, Val>>(env: &Env, value: T) -> Val {
    value.into_val(env)
}

/// Event data as the map `#[contractevent]` publishes: field name to value.
fn data(env: &Env, fields: &[(&str, Val)]) -> Val {
    let mut map = Map::<Symbol, Val>::new(env);
    for (name, value) in fields {
        map.set(sym(env, name), *value);
    }
    map.into_val(env)
}

#[test]
fn member_joined_shape() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let member = Address::generate(&env);

    env.as_contract(&s.group.address, || {
        MemberJoined {
            member: member.clone(),
            position: 1,
            stake: 50,
        }
        .publish(&env)
    });

    assert_last_event(
        &env,
        &s.group.address,
        (sym(&env, "member_joined"), member).into_val(&env),
        data(
            &env,
            &[("position", val(&env, 1u32)), ("stake", val(&env, 50i128))],
        ),
    );
}

#[test]
fn member_left_shape() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let member = Address::generate(&env);

    env.as_contract(&s.group.address, || {
        MemberLeft {
            member: member.clone(),
            refund: 50,
        }
        .publish(&env)
    });

    assert_last_event(
        &env,
        &s.group.address,
        (sym(&env, "member_left"), member).into_val(&env),
        data(&env, &[("refund", val(&env, 50i128))]),
    );
}

#[test]
fn group_started_shape() {
    let env = Env::default();
    let s = Setup::new(&env, 3);

    env.as_contract(&s.group.address, || {
        GroupStarted {
            member_count: 3,
            started_at: 1_000,
        }
        .publish(&env)
    });

    assert_last_event(
        &env,
        &s.group.address,
        (sym(&env, "group_started"),).into_val(&env),
        data(
            &env,
            &[
                ("member_count", val(&env, 3u32)),
                ("started_at", val(&env, 1_000u64)),
            ],
        ),
    );
}

#[test]
fn cycle_started_shape() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let recipient = Address::generate(&env);

    env.as_contract(&s.group.address, || {
        CycleStarted {
            cycle: 2,
            recipient: recipient.clone(),
            deadline: 9_000,
        }
        .publish(&env)
    });

    let data: Val = data(
        &env,
        &[
            ("recipient", val(&env, recipient)),
            ("deadline", val(&env, 9_000u64)),
        ],
    );
    assert_last_event(
        &env,
        &s.group.address,
        (sym(&env, "cycle_started"), 2u32).into_val(&env),
        data,
    );
}

#[test]
fn contribution_made_shape() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let member = Address::generate(&env);

    env.as_contract(&s.group.address, || {
        ContributionMade {
            member: member.clone(),
            cycle: 1,
            amount: 50,
        }
        .publish(&env)
    });

    assert_last_event(
        &env,
        &s.group.address,
        (sym(&env, "contribution_made"), member).into_val(&env),
        data(
            &env,
            &[("cycle", val(&env, 1u32)), ("amount", val(&env, 50i128))],
        ),
    );
}

#[test]
fn stake_slashed_shape() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let member = Address::generate(&env);

    env.as_contract(&s.group.address, || {
        StakeSlashed {
            member: member.clone(),
            cycle: 2,
            amount: 50,
        }
        .publish(&env)
    });

    assert_last_event(
        &env,
        &s.group.address,
        (sym(&env, "stake_slashed"), member).into_val(&env),
        data(
            &env,
            &[("cycle", val(&env, 2u32)), ("amount", val(&env, 50i128))],
        ),
    );
}

#[test]
fn payout_released_shape() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let recipient = Address::generate(&env);

    env.as_contract(&s.group.address, || {
        PayoutReleased {
            recipient: recipient.clone(),
            cycle: 1,
            amount: 150,
        }
        .publish(&env)
    });

    assert_last_event(
        &env,
        &s.group.address,
        (sym(&env, "payout_released"), recipient).into_val(&env),
        data(
            &env,
            &[("cycle", val(&env, 1u32)), ("amount", val(&env, 150i128))],
        ),
    );
}

#[test]
fn group_completed_shape() {
    let env = Env::default();
    let s = Setup::new(&env, 3);

    env.as_contract(&s.group.address, || {
        GroupCompleted {
            completed_at: 5_000,
        }
        .publish(&env)
    });

    assert_last_event(
        &env,
        &s.group.address,
        (sym(&env, "group_completed"),).into_val(&env),
        data(&env, &[("completed_at", val(&env, 5_000u64))]),
    );
}

#[test]
fn member_invited_shape() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let member = Address::generate(&env);

    env.as_contract(&s.group.address, || {
        MemberInvited {
            member: member.clone(),
        }
        .publish(&env)
    });

    assert_last_event(
        &env,
        &s.group.address,
        (sym(&env, "member_invited"), member).into_val(&env),
        data(&env, &[]),
    );
}

#[test]
fn invite_revoked_shape() {
    let env = Env::default();
    let s = Setup::new(&env, 3);
    let member = Address::generate(&env);

    env.as_contract(&s.group.address, || {
        InviteRevoked {
            member: member.clone(),
        }
        .publish(&env)
    });

    assert_last_event(
        &env,
        &s.group.address,
        (sym(&env, "invite_revoked"), member).into_val(&env),
        data(&env, &[]),
    );
}
