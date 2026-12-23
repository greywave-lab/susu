import { describe, expect, it } from 'vitest';
import {
  circleAddressFrom,
  isAccountAddress,
  isContractAddress,
  parseAccountList,
  shortAddress,
} from '@/lib/stellar/address';

const ACCOUNT = 'GDPQYF3TVWJMU5O3XE5OLELR5T5JS2M7JTTSRERAAUFIEMYFNHZKIW34';
const OTHER_ACCOUNT = 'GDCCQHMBSRACCJQXSHDGH7WJCYCVST6VYDOFC4ORHMVD6JRZLI4ZXSSJ';
const CONTRACT = 'CALLKM364UICPA2XORWCF6Z76EBSSWB6C6RVAIYBG5DP2B5BRVF2XRAT';

describe('isAccountAddress / isContractAddress', () => {
  it('accepts valid addresses of the right kind only', () => {
    expect(isAccountAddress(ACCOUNT)).toBe(true);
    expect(isContractAddress(CONTRACT)).toBe(true);
    expect(isAccountAddress(CONTRACT)).toBe(false);
    expect(isContractAddress(ACCOUNT)).toBe(false);
  });

  it('rejects a bad checksum, wrong length and garbage', () => {
    const typo = `${ACCOUNT.slice(0, -1)}${ACCOUNT.endsWith('A') ? 'B' : 'A'}`;
    for (const value of [typo, ACCOUNT.slice(1), '', 'GABC', 'not an address']) {
      expect(isAccountAddress(value)).toBe(false);
    }
  });
});

describe('shortAddress', () => {
  it('keeps the first and last four characters', () => {
    expect(shortAddress(ACCOUNT)).toBe('GDPQ…IW34');
  });
});

describe('parseAccountList', () => {
  it('splits on spaces, commas and new lines, de-duplicates, and flags invalid entries', () => {
    expect(parseAccountList(`${ACCOUNT}, ${OTHER_ACCOUNT}\n${ACCOUNT}  nope`)).toEqual({
      valid: [ACCOUNT, OTHER_ACCOUNT],
      invalid: ['nope'],
    });
  });
});

describe('circleAddressFrom', () => {
  it('reads a bare address or one inside an invite link', () => {
    expect(circleAddressFrom(CONTRACT)).toBe(CONTRACT);
    expect(circleAddressFrom(`https://susu-cycle.vercel.app/groups/${CONTRACT}/join`)).toBe(
      CONTRACT,
    );
  });

  it('returns null for anything else', () => {
    expect(circleAddressFrom(ACCOUNT)).toBeNull();
    expect(circleAddressFrom('circle-01')).toBeNull();
  });
});
