//! Moving the circle's token in and out of the contract.

use soroban_sdk::{token::TokenClient, Address, Env};

/// Moves `amount` from `from` into this contract. `from` must have authorized it.
pub fn pull(env: &Env, token: &Address, from: &Address, amount: i128) {
    if amount > 0 {
        TokenClient::new(env, token).transfer(from, env.current_contract_address(), &amount);
    }
}

/// Moves `amount` from this contract to `to`.
pub fn push(env: &Env, token: &Address, to: &Address, amount: i128) {
    if amount > 0 {
        TokenClient::new(env, token).transfer(&env.current_contract_address(), to, &amount);
    }
}
