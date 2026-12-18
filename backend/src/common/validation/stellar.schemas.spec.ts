import { accountAddress, contractAddress } from '../../../test/support/builders.js';
import { accountAddressSchema, contractAddressSchema } from './stellar.schemas.js';

describe('Stellar address schemas', () => {
  it('accepts a contract address and rejects an account address', () => {
    expect(contractAddressSchema.safeParse(contractAddress()).success).toBe(true);
    expect(contractAddressSchema.safeParse(accountAddress()).success).toBe(false);
  });

  it('accepts an account address and rejects a contract address', () => {
    expect(accountAddressSchema.safeParse(accountAddress()).success).toBe(true);
    expect(accountAddressSchema.safeParse(contractAddress()).success).toBe(false);
  });

  it.each(['', '123', 'GABC', 'not an address'])('rejects garbage: "%s"', (value) => {
    expect(contractAddressSchema.safeParse(value).success).toBe(false);
    expect(accountAddressSchema.safeParse(value).success).toBe(false);
  });
});
