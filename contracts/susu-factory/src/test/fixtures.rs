extern crate std;

use crate::{SusuFactory, SusuFactoryClient};
use soroban_sdk::{
    testutils::{Address as _, Events as _},
    token::StellarAssetClient,
    vec, Address, Bytes, BytesN, Env, IntoVal, Symbol, Val, Vec,
};
use susu_types::GroupConfig;

/// 100 tokens, with the 7 decimals Stellar assets use.
pub const AMOUNT: i128 = 100_0000000;

/// One week.
pub const DURATION: u64 = 7 * 24 * 60 * 60;

/// Path of the built group contract, relative to this crate.
const GROUP_WASM: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../target/wasm32v1-none/release/susu_group.wasm"
);

/// A deployed factory. All signatures are mocked.
pub struct Setup<'a> {
    pub env: &'a Env,
    pub admin: Address,
    pub factory: SusuFactoryClient<'a>,
}

impl<'a> Setup<'a> {
    /// A factory pointing at a placeholder group code hash. Enough for
    /// everything except actually deploying circles.
    pub fn new(env: &'a Env) -> Self {
        Self::with_wasm_hash(env, placeholder_hash(env))
    }

    /// A factory pointing at the real, uploaded group contract code.
    pub fn with_group_wasm(env: &'a Env) -> Self {
        let hash = upload_group_wasm(env);
        Self::with_wasm_hash(env, hash)
    }

    fn with_wasm_hash(env: &'a Env, hash: BytesN<32>) -> Self {
        env.mock_all_auths();
        let admin = Address::generate(env);
        let id = env.register(SusuFactory, (admin.clone(), hash));
        Setup {
            env,
            admin,
            factory: SusuFactoryClient::new(env, &id),
        }
    }

    /// A valid config for a circle saving in a new test token, plus a client
    /// to mint that token.
    pub fn config(&self, max_members: u32) -> (GroupConfig, StellarAssetClient<'a>) {
        let sac = self
            .env
            .register_stellar_asset_contract_v2(Address::generate(self.env));
        let config = GroupConfig {
            token: sac.address(),
            contribution_amount: AMOUNT,
            cycle_duration: DURATION,
            max_members,
            first_due: None,
            invite_only: false,
        };
        (config, StellarAssetClient::new(self.env, &sac.address()))
    }

    /// A new initiator holding enough tokens to pay their stake.
    pub fn funded_initiator(&self, token: &StellarAssetClient) -> Address {
        let initiator = Address::generate(self.env);
        token.mint(&initiator, &(AMOUNT * 10));
        initiator
    }
}

pub fn placeholder_hash(env: &Env) -> BytesN<32> {
    BytesN::from_array(env, &[7; 32])
}

fn upload_group_wasm(env: &Env) -> BytesN<32> {
    let bytes = std::fs::read(GROUP_WASM).unwrap_or_else(|_| {
        panic!(
            "group contract not built at {GROUP_WASM}. Run: \
             cargo build -p susu-group --release --target wasm32v1-none"
        )
    });
    env.deployer()
        .upload_contract_wasm(Bytes::from_slice(env, &bytes))
}

/// Asserts that the most recent event was published by `contract` with
/// exactly these topics and data.
pub fn assert_last_event(env: &Env, contract: &Address, topics: Vec<Val>, data: Val) {
    let last = env.events().all().last().expect("no events were published");
    assert_eq!(vec![env, last], vec![env, (contract.clone(), topics, data)]);
}

/// Asserts that some event in the last invocation has this topic as its name.
pub fn assert_event_named(env: &Env, name: &str) {
    let topic: Val = Symbol::new(env, name).into_val(env);
    let found = env.events().all().iter().any(|(_, topics, _)| {
        topics
            .first()
            .is_some_and(|first| vec![env, first] == vec![env, topic])
    });
    assert!(found, "expected a `{name}` event");
}
