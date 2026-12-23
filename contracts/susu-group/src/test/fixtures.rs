extern crate std;

use crate::{SusuGroup, SusuGroupClient};
use soroban_sdk::{
    testutils::{Address as _, Events as _, Ledger as _},
    token::{StellarAssetClient, TokenClient},
    vec, Address, Env, IntoVal, Symbol, Val, Vec,
};
use susu_types::GroupConfig;

/// 100 tokens, with the 7 decimals Stellar assets use.
pub const AMOUNT: i128 = 100_0000000;

/// One week.
pub const DURATION: u64 = 7 * 24 * 60 * 60;

/// Enough for a member to pay their stake and every cycle of the largest circle.
pub const STARTING_BALANCE: i128 = AMOUNT * 20;

/// A deployed circle with a funded initiator, as the factory would create it.
pub struct Setup<'a> {
    pub env: &'a Env,
    pub factory: Address,
    pub initiator: Address,
    pub config: GroupConfig,
    pub token: TokenClient<'a>,
    pub token_admin: StellarAssetClient<'a>,
    pub group: SusuGroupClient<'a>,
}

impl<'a> Setup<'a> {
    /// Deploys a circle for `max_members` members, open to anyone and with
    /// no first due date. All signatures are mocked.
    pub fn new(env: &'a Env, max_members: u32) -> Self {
        Self::with_options(env, max_members, None, false)
    }

    /// Deploys an invite-only circle for `max_members` members.
    pub fn invite_only(env: &'a Env, max_members: u32) -> Self {
        Self::with_options(env, max_members, None, true)
    }

    /// Deploys a circle whose first contributions are due at `first_due`.
    pub fn due_at(env: &'a Env, max_members: u32, first_due: u64) -> Self {
        Self::with_options(env, max_members, Some(first_due), false)
    }

    /// Deploys a circle with every option. All signatures are mocked.
    pub fn with_options(
        env: &'a Env,
        max_members: u32,
        first_due: Option<u64>,
        invite_only: bool,
    ) -> Self {
        env.mock_all_auths();

        let issuer = Address::generate(env);
        let sac = env.register_stellar_asset_contract_v2(issuer);
        let token = TokenClient::new(env, &sac.address());
        let token_admin = StellarAssetClient::new(env, &sac.address());

        let factory = Address::generate(env);
        let initiator = Address::generate(env);
        token_admin.mint(&initiator, &STARTING_BALANCE);

        let config = GroupConfig {
            token: sac.address(),
            contribution_amount: AMOUNT,
            cycle_duration: DURATION,
            max_members,
            first_due,
            invite_only,
        };
        let id = env.register(
            SusuGroup,
            (factory.clone(), initiator.clone(), config.clone()),
        );

        Setup {
            env,
            factory,
            initiator,
            config,
            token,
            token_admin,
            group: SusuGroupClient::new(env, &id),
        }
    }

    /// A new address with `STARTING_BALANCE` tokens.
    pub fn funded_account(&self) -> Address {
        let account = Address::generate(self.env);
        self.token_admin.mint(&account, &STARTING_BALANCE);
        account
    }

    /// Adds `count` funded members after the initiator, and returns them.
    pub fn join_members(&self, count: u32) -> std::vec::Vec<Address> {
        (0..count)
            .map(|_| {
                let member = self.funded_account();
                self.group.join(&member);
                member
            })
            .collect()
    }

    /// Moves ledger time forward.
    pub fn advance_time(&self, seconds: u64) {
        self.env
            .ledger()
            .with_mut(|ledger| ledger.timestamp += seconds);
    }

    pub fn balance(&self, account: &Address) -> i128 {
        self.token.balance(account)
    }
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
