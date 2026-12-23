import { type rpc, scValToNative, type xdr } from '@stellar/stellar-sdk';
import type { CircleStatus } from '../../domain/circle.js';
import type { ChainEventRecord } from '../chain-source.js';

// Turns Soroban values into plain JSON the database and API can hold.

/** bigint -> decimal string, bytes -> hex, recursively. Strkeys stay strings. */
export function toJson(value: unknown): unknown {
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Uint8Array) return Buffer.from(value).toString('hex');
  if (Array.isArray(value)) return value.map(toJson);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toJson(v)]));
  }
  return value ?? null;
}

export function decodeScVal(value: xdr.ScVal): unknown {
  return toJson(scValToNative(value));
}

/** The event index from an RPC event id ("<toid>-<index>"). */
export function eventIndexFromId(id: string): number {
  const index = Number(id.split('-')[1]);
  return Number.isInteger(index) ? index : 0;
}

/**
 * Decodes an RPC event. Returns null for events Susu doesn't publish: those
 * from failed calls, or without a name (a symbol) as the first topic.
 */
export function decodeEvent(raw: rpc.Api.EventResponse): ChainEventRecord | null {
  if (raw.inSuccessfulContractCall === false || !raw.contractId) return null;
  const [nameVal, ...rest] = raw.topic;
  const name: unknown = nameVal ? scValToNative(nameVal) : undefined;
  if (typeof name !== 'string' || name.length === 0) return null;
  return {
    id: raw.id,
    contractAddress: raw.contractId.contractId(),
    name,
    topics: rest.map(decodeScVal),
    data: decodeScVal(raw.value),
    ledger: raw.ledger,
    ledgerClosedAt: new Date(raw.ledgerClosedAt),
    txHash: raw.txHash,
    eventIndex: eventIndexFromId(raw.id),
  };
}

/** A contract enum variant (`["Forming"]` or `"Forming"`) as a CircleStatus. */
export function toCircleStatus(value: unknown): CircleStatus {
  const variant = Array.isArray(value) ? value[0] : value;
  switch (String(variant).toLowerCase()) {
    case 'forming':
      return 'forming';
    case 'active':
      return 'active';
    case 'completed':
      return 'completed';
    default:
      throw new Error(`Unknown group status: ${JSON.stringify(value)}`);
  }
}
