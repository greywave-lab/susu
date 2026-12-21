use super::fixtures::Setup;
use crate::deploy;
use soroban_sdk::{testutils::Address as _, Address, Env};

#[test]
fn salt_is_deterministic() {
    let env = Env::default();
    let s = Setup::new(&env);
    let initiator = Address::generate(&env);

    env.as_contract(&s.factory.address, || {
        assert_eq!(
            deploy::salt(&env, &initiator, 0),
            deploy::salt(&env, &initiator, 0)
        );
    });
}

#[test]
fn salt_differs_by_index_and_initiator() {
    let env = Env::default();
    let s = Setup::new(&env);
    let a = Address::generate(&env);
    let b = Address::generate(&env);

    env.as_contract(&s.factory.address, || {
        assert_ne!(deploy::salt(&env, &a, 0), deploy::salt(&env, &a, 1));
        assert_ne!(deploy::salt(&env, &a, 0), deploy::salt(&env, &b, 0));
    });
}
