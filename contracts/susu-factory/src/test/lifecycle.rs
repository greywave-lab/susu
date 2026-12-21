//! End to end: a circle created by the factory runs a full rotation.

use super::fixtures::{Setup, AMOUNT};
use soroban_sdk::{testutils::Address as _, token::TokenClient, Address, Env};
use susu_group::{GroupStatus, SusuGroupClient};

#[test]
fn a_factory_circle_runs_a_full_rotation() {
    let env = Env::default();
    let s = Setup::with_group_wasm(&env);
    let (config, token_admin) = s.config(3);
    let token = TokenClient::new(&env, &config.token);
    let initiator = s.funded_initiator(&token_admin);

    let address = s.factory.create_group(&initiator, &config);
    let group = SusuGroupClient::new(&env, &address);

    let members: [Address; 2] = [Address::generate(&env), Address::generate(&env)];
    for member in &members {
        token_admin.mint(member, &(AMOUNT * 10));
        group.join(member);
    }
    assert_eq!(group.state().status, GroupStatus::Active);

    let order = [initiator.clone(), members[0].clone(), members[1].clone()];
    let before: [i128; 3] = order.clone().map(|m| token.balance(&m));

    for cycle in 1..=3u32 {
        assert_eq!(group.cycle(&cycle).recipient, order[(cycle - 1) as usize]);
        for member in &order {
            group.contribute(member);
        }
        group.advance();
    }

    assert_eq!(group.state().status, GroupStatus::Completed);
    // Each member paid 3 contributions and received one 3-contribution pot.
    // Members who joined after `before` was taken also got their stake back.
    assert_eq!(token.balance(&order[0]), before[0] + AMOUNT);
    assert_eq!(token.balance(&order[1]), before[1] + AMOUNT);
    assert_eq!(token.balance(&order[2]), before[2] + AMOUNT);
    assert_eq!(token.balance(&address), 0);
}
