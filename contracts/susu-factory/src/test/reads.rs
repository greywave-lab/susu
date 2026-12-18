extern crate std;

use super::fixtures::Setup;
use crate::{storage, types::MAX_PAGE_SIZE, FactoryError};
use soroban_sdk::{testutils::Address as _, vec, Address, Env};

/// Registers `count` fake circles for `initiator` directly in storage.
fn seed(env: &Env, s: &Setup, initiator: &Address, count: u32) -> std::vec::Vec<Address> {
    (0..count)
        .map(|_| {
            let group = Address::generate(env);
            env.as_contract(&s.factory.address, || {
                storage::push_initiator_group(env, initiator, &group)
            });
            group
        })
        .collect()
}

#[test]
fn unknown_addresses_are_not_groups() {
    let env = Env::default();
    let s = Setup::new(&env);
    let stranger = Address::generate(&env);

    assert!(!s.factory.is_group(&stranger));
    let err = s.factory.try_group(&stranger).unwrap_err().unwrap();
    assert_eq!(err, FactoryError::GroupNotFound.into());
}

#[test]
fn initiator_with_no_circles_has_an_empty_list() {
    let env = Env::default();
    let s = Setup::new(&env);
    let initiator = Address::generate(&env);

    assert_eq!(s.factory.initiator_group_count(&initiator), 0);
    assert_eq!(s.factory.initiator_groups(&initiator, &0, &10), vec![&env]);
}

#[test]
fn initiator_groups_pages_oldest_first() {
    let env = Env::default();
    let s = Setup::new(&env);
    let initiator = Address::generate(&env);
    let g = seed(&env, &s, &initiator, 5);

    assert_eq!(s.factory.initiator_group_count(&initiator), 5);
    assert_eq!(
        s.factory.initiator_groups(&initiator, &0, &2),
        vec![&env, g[0].clone(), g[1].clone()]
    );
    assert_eq!(
        s.factory.initiator_groups(&initiator, &2, &2),
        vec![&env, g[2].clone(), g[3].clone()]
    );
    assert_eq!(
        s.factory.initiator_groups(&initiator, &4, &2),
        vec![&env, g[4].clone()]
    );
    assert_eq!(s.factory.initiator_groups(&initiator, &5, &2), vec![&env]);
}

#[test]
fn page_size_must_be_between_one_and_the_max() {
    let env = Env::default();
    let s = Setup::new(&env);
    let initiator = Address::generate(&env);

    for limit in [0, MAX_PAGE_SIZE + 1] {
        let err = s
            .factory
            .try_initiator_groups(&initiator, &0, &limit)
            .unwrap_err()
            .unwrap();
        assert_eq!(err, FactoryError::InvalidPageSize.into(), "limit {limit}");
    }
}
