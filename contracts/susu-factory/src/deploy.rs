//! Deploying a new circle's contract.

use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    vec,
    xdr::ToXdr,
    Address, Bytes, BytesN, Env, IntoVal, Symbol, Val, Vec,
};
use susu_types::GroupConfig;

/// Salt for an initiator's `index`-th circle: sha256(initiator XDR || index).
///
/// Unique per creation without a global counter, because each initiator's
/// count only ever grows. Deterministic, so a circle's address can be
/// predicted before it's created.
pub fn salt(env: &Env, initiator: &Address, index: u32) -> BytesN<32> {
    let mut data: Bytes = initiator.clone().to_xdr(env);
    data.extend_from_array(&index.to_be_bytes());
    env.crypto().sha256(&data).to_bytes()
}

/// Deploys a `susu-group` contract from `wasm_hash` and runs its constructor
/// with this factory as `factory`. Returns the new circle's address.
///
/// The group constructor calls `factory.require_auth()`, so a circle can only
/// claim to come from a factory that really deployed it. A contract's own
/// authorization isn't implied for a constructor the host runs during
/// deployment, so the factory pre-authorizes exactly one call: the
/// `__constructor` of the address it's about to create, with these exact
/// arguments. Nothing else is authorized on the factory's behalf.
///
/// The constructor also pulls the initiator's stake. The initiator's signature
/// on `create_group` covers that, because the transfer is part of the same
/// authorized call tree.
pub fn deploy_group(
    env: &Env,
    wasm_hash: &BytesN<32>,
    salt: BytesN<32>,
    initiator: &Address,
    config: &GroupConfig,
) -> Address {
    let deployer = env.deployer().with_current_contract(salt);
    let args: Vec<Val> = (
        env.current_contract_address(),
        initiator.clone(),
        config.clone(),
    )
        .into_val(env);

    env.authorize_as_current_contract(vec![
        env,
        InvokerContractAuthEntry::Contract(SubContractInvocation {
            context: ContractContext {
                contract: deployer.deployed_address(),
                fn_name: Symbol::new(env, "__constructor"),
                args: args.clone(),
            },
            sub_invocations: vec![env],
        }),
    ]);

    deployer.deploy_v2(wasm_hash.clone(), args)
}
