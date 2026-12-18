use super::fixtures::Setup;
use crate::{storage, types::GroupRecord};
use soroban_sdk::{testutils::Address as _, Address, Env};

#[test]
fn group_record_round_trip() {
    let env = Env::default();
    let s = Setup::new(&env);
    let record = GroupRecord {
        group: Address::generate(&env),
        initiator: Address::generate(&env),
        created_at: 10,
    };

    env.as_contract(&s.factory.address, || {
        assert_eq!(storage::group(&env, &record.group), None);
        storage::set_group(&env, &record);
        assert_eq!(storage::group(&env, &record.group), Some(record.clone()));
    });
}

#[test]
fn initiator_index_appends_in_order() {
    let env = Env::default();
    let s = Setup::new(&env);
    let initiator = Address::generate(&env);
    let (g0, g1) = (Address::generate(&env), Address::generate(&env));

    env.as_contract(&s.factory.address, || {
        assert_eq!(storage::initiator_group_count(&env, &initiator), 0);
        assert_eq!(storage::push_initiator_group(&env, &initiator, &g0), 0);
        assert_eq!(storage::push_initiator_group(&env, &initiator, &g1), 1);
        assert_eq!(storage::initiator_group_count(&env, &initiator), 2);
        assert_eq!(
            storage::initiator_group(&env, &initiator, 0),
            Some(g0.clone())
        );
        assert_eq!(
            storage::initiator_group(&env, &initiator, 1),
            Some(g1.clone())
        );
        assert_eq!(storage::initiator_group(&env, &initiator, 2), None);
    });
}

#[test]
fn pending_admin_can_be_cleared() {
    let env = Env::default();
    let s = Setup::new(&env);
    let next = Address::generate(&env);

    env.as_contract(&s.factory.address, || {
        storage::set_pending_admin(&env, &next);
        storage::clear_pending_admin(&env);
        assert_eq!(storage::pending_admin(&env), None);
    });
}
