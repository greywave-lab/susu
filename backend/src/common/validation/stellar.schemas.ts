import { StrKey } from '@stellar/stellar-sdk';
import { z } from 'zod';

/** A Stellar contract address (C...), e.g. a circle's group contract. */
export const contractAddressSchema = z
  .string()
  .refine((value) => StrKey.isValidContract(value), 'must be a Stellar contract address (C...)')
  .meta({
    description: 'Stellar contract address (C...)',
    example: 'CBLOTTPHB3H7PWC6TLE7WDQXHBO5PCLPIZ7TQSAEOSGKVNLSMO5F2ZTV',
  });

/** A Stellar account address (G...), i.e. a wallet. */
export const accountAddressSchema = z
  .string()
  .refine(
    (value) => StrKey.isValidEd25519PublicKey(value),
    'must be a Stellar account address (G...)',
  )
  .meta({
    description: 'Stellar account address (G...)',
    example: 'GDMVDJJ5DS6LR4AV3ZLFWDIGGFRIJIRWY6JJXPYEO2F2SW4CD5XIIQED',
  });
