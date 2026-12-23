/**
 * Stellar strkey checks, without pulling the Stellar SDK into the browser
 * bundle: base32 decode, version byte, and CRC16-XModem checksum.
 */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Version bytes: account (G...) and contract (C...). */
const VERSION = { account: 6 << 3, contract: 2 << 3 } as const;

function base32Decode(input: string): Uint8Array | null {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of input) {
    const index = ALPHABET.indexOf(char);
    if (index === -1) return null;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Uint8Array.from(out);
}

function crc16xmodem(bytes: Uint8Array): number {
  let crc = 0;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

function isValidStrKey(value: string, version: number): boolean {
  if (typeof value !== 'string' || value.length !== 56) return false;
  const decoded = base32Decode(value);
  if (!decoded || decoded.length !== 35 || decoded[0] !== version) return false;
  const payload = decoded.subarray(0, 33);
  const checksum = decoded[33] | (decoded[34] << 8);
  return crc16xmodem(payload) === checksum;
}

/** A Stellar account address (G...): a wallet. */
export function isAccountAddress(value: string): boolean {
  return isValidStrKey(value, VERSION.account);
}

/** A Stellar contract address (C...): e.g. a circle. */
export function isContractAddress(value: string): boolean {
  return isValidStrKey(value, VERSION.contract);
}

/** "GDPQ…IW34": the first and last four characters. */
export function shortAddress(address: string): string {
  return address.length > 10 ? `${address.slice(0, 4)}…${address.slice(-4)}` : address;
}

/**
 * Splits pasted text (commas, spaces, new lines) into unique, trimmed entries,
 * and sorts them into valid account addresses and everything else.
 */
export function parseAccountList(text: string): { valid: string[]; invalid: string[] } {
  const entries = [...new Set(text.split(/[\s,;]+/).map((entry) => entry.trim()))].filter(Boolean);
  return {
    valid: entries.filter(isAccountAddress),
    invalid: entries.filter((entry) => !isAccountAddress(entry)),
  };
}

/**
 * The circle address in a pasted contract address or invite link
 * (e.g. https://susu-cycle.vercel.app/groups/C.../join), or null.
 */
export function circleAddressFrom(input: string): string | null {
  const match = input.trim().match(/C[A-Z2-7]{55}/);
  return match && isContractAddress(match[0]) ? match[0] : null;
}
