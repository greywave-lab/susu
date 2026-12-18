use super::fixtures::{placeholder_hash, Setup};
use soroban_sdk::Env;

#[test]
fn stores_admin_and_group_wasm_hash() {
    let env = Env::default();
    let s = Setup::new(&env);

    assert_eq!(s.factory.admin(), s.admin);
    assert_eq!(s.factory.group_wasm_hash(), placeholder_hash(&env));
}

#[test]
fn starts_unpaused_with_no_pending_admin() {
    let env = Env::default();
    let s = Setup::new(&env);

    assert!(!s.factory.is_paused());
    assert_eq!(s.factory.pending_admin(), None);
}
