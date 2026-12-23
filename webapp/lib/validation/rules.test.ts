import { describe, expect, it } from 'vitest';
import {
  accountAddressError,
  activityLimitError,
  amountError,
  contractAddressError,
  cycleDurationError,
  firstDueError,
  MAX_CYCLE_DURATION,
  MAX_FIRST_DUE_DELAY,
  MAX_INVITES_PER_CALL,
  maxMembersError,
  MIN_CYCLE_DURATION,
  paginationError,
  parseInviteList,
} from '@/lib/validation/rules';

const ACCOUNT = 'GDPQYF3TVWJMU5O3XE5OLELR5T5JS2M7JTTSRERAAUFIEMYFNHZKIW34';
const OTHER = 'GDCCQHMBSRACCJQXSHDGH7WJCYCVST6VYDOFC4ORHMVD6JRZLI4ZXSSJ';
const CONTRACT = 'CALLKM364UICPA2XORWCF6Z76EBSSWB6C6RVAIYBG5DP2B5BRVF2XRAT';
const NOW = new Date('2027-01-10T12:00:00Z');

/** A valid account address (G...) for any seed byte: base32(version + 32 bytes + CRC16-XModem). */
function accountFor(seed: number): string {
  const payload = new Uint8Array(33);
  payload[0] = 6 << 3;
  payload.fill(seed, 1);
  let crc = 0;
  for (const byte of payload) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++)
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  const bytes = [...payload, crc & 0xff, crc >> 8];
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += alphabet[(value << (5 - bits)) & 31];
  return out;
}

describe('addresses', () => {
  it('accepts the right kind of strkey only', () => {
    expect(accountAddressError(ACCOUNT)).toBeNull();
    expect(accountAddressError(` ${ACCOUNT} `)).toBeNull();
    expect(contractAddressError(CONTRACT)).toBeNull();
    expect(accountAddressError(CONTRACT)).toMatch(/wallet address/);
    expect(contractAddressError(ACCOUNT)).toMatch(/circle address/);
  });

  it('asks for a value when empty, and rejects garbage and bad checksums', () => {
    expect(accountAddressError('')).toMatch(/Enter/);
    expect(contractAddressError('  ')).toMatch(/Enter/);
    const typo = `${ACCOUNT.slice(0, -1)}${ACCOUNT.endsWith('A') ? 'B' : 'A'}`;
    for (const bad of [typo, 'GABC', 'circle-01']) {
      expect(accountAddressError(bad)).not.toBeNull();
      expect(contractAddressError(bad)).not.toBeNull();
    }
  });
});

describe('amountError', () => {
  it('accepts positive amounts with up to 7 decimals', () => {
    for (const ok of ['1', '0.0000001', '50', '12.5', '1000000.1234567']) {
      expect(amountError(ok)).toBeNull();
    }
  });

  it('rejects empty, zero, negative, too many decimals and non-numbers', () => {
    expect(amountError('')).toMatch(/Enter an amount/);
    for (const bad of ['0', '0.0000000', '-1', '1.12345678', 'abc', '1,5', '1e3']) {
      expect(amountError(bad), bad).toMatch(/above 0/);
    }
  });
});

describe('cycleDurationError', () => {
  it('accepts 60 seconds to 365 days', () => {
    expect(cycleDurationError(MIN_CYCLE_DURATION)).toBeNull();
    expect(cycleDurationError(MAX_CYCLE_DURATION)).toBeNull();
    expect(MAX_CYCLE_DURATION).toBe(31_536_000);
  });

  it('rejects anything outside, and fractions', () => {
    for (const bad of [0, 59, MAX_CYCLE_DURATION + 1, 60.5]) {
      expect(cycleDurationError(bad)).not.toBeNull();
    }
  });
});

describe('maxMembersError', () => {
  it('accepts 2 to 12', () => {
    expect(maxMembersError(2)).toBeNull();
    expect(maxMembersError(12)).toBeNull();
  });

  it('rejects 1, 13 and fractions', () => {
    for (const bad of [1, 13, 2.5, 0]) expect(maxMembersError(bad)).not.toBeNull();
  });
});

describe('firstDueError', () => {
  const secondsFromNow = (s: number) => new Date(NOW.getTime() + s * 1000);

  it('is optional', () => {
    expect(firstDueError(undefined, NOW)).toBeNull();
  });

  it('accepts one second ahead up to exactly a year ahead', () => {
    expect(firstDueError(secondsFromNow(1), NOW)).toBeNull();
    expect(firstDueError(secondsFromNow(MAX_FIRST_DUE_DELAY), NOW)).toBeNull();
  });

  it('rejects now, the past, more than a year ahead, and invalid dates', () => {
    expect(firstDueError(NOW, NOW)).toMatch(/future/);
    expect(firstDueError(secondsFromNow(-1), NOW)).toMatch(/future/);
    expect(firstDueError(secondsFromNow(MAX_FIRST_DUE_DELAY + 1), NOW)).toMatch(/year/);
    expect(firstDueError(new Date('nope'), NOW)).toMatch(/valid/);
  });
});

describe('parseInviteList', () => {
  it('splits on spaces, commas and new lines', () => {
    expect(parseInviteList(`${ACCOUNT},\n${OTHER}`)).toEqual({
      addresses: [ACCOUNT, OTHER],
      error: null,
    });
  });

  it('needs at least one address', () => {
    expect(parseInviteList('  ').error).toMatch(/at least one/);
  });

  it('rejects invalid entries and names them', () => {
    expect(parseInviteList(`${ACCOUNT} nope ${CONTRACT}`).error).toMatch(/nope/);
  });

  it('rejects duplicates', () => {
    expect(parseInviteList(`${ACCOUNT} ${ACCOUNT}`).error).toMatch(/once/);
  });

  it('skips existing invites and members, and errors when nothing is new', () => {
    expect(parseInviteList(`${ACCOUNT} ${OTHER}`, [ACCOUNT]).addresses).toEqual([OTHER]);
    expect(parseInviteList(ACCOUNT, [ACCOUNT]).error).toMatch(/already/);
  });

  it(`accepts up to ${MAX_INVITES_PER_CALL} addresses and rejects more`, () => {
    const addresses = Array.from({ length: MAX_INVITES_PER_CALL + 1 }, (_, i) => accountFor(i + 1));
    expect(addresses.every((a) => accountAddressError(a) === null)).toBe(true);
    expect(parseInviteList(addresses.slice(0, MAX_INVITES_PER_CALL).join(' ')).error).toBeNull();
    expect(parseInviteList(addresses.join(' ')).error).toMatch(/At most 20/);
  });
});

describe('pagination', () => {
  it('accepts limit 1..100 and offset >= 0', () => {
    expect(paginationError(1, 0)).toBeNull();
    expect(paginationError(100, 40)).toBeNull();
  });

  it('rejects out-of-range values', () => {
    expect(paginationError(0, 0)).toMatch(/limit/);
    expect(paginationError(101, 0)).toMatch(/limit/);
    expect(paginationError(20, -1)).toMatch(/offset/);
  });

  it('checks the activity limit', () => {
    expect(activityLimitError(1)).toBeNull();
    expect(activityLimitError(100)).toBeNull();
    expect(activityLimitError(0)).not.toBeNull();
    expect(activityLimitError(101)).not.toBeNull();
  });
});
