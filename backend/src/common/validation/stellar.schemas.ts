import { StrKey } from '@stellar/stellar-sdk';
import { z } from 'zod';

/** A Stellar contract address (C...), e.g. a circle's group contract. */
export const contractAddressSchema = z
  .string()
  .refine((value) => StrKey.isValidContract(value), 'must be a Stellar contract address (C...)');

/** A Stellar account address (G...), i.e. a wallet. */
export const accountAddressSchema = z
  .string()
  .refine(
    (value) => StrKey.isValidEd25519PublicKey(value),
    'must be a Stellar account address (G...)',
  );
