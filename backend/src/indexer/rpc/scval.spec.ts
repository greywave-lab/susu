import { Address, Contract, nativeToScVal, type rpc, xdr } from '@stellar/stellar-sdk';
import { accountAddress, contractAddress } from '../../../test/support/builders.js';
import { eventFilters } from './soroban-chain-source.js';
import { decodeEvent, eventIndexFromId, toCircleStatus, toJson } from './scval.js';

describe('toJson', () => {
  it('turns bigints into decimal strings and bytes into hex, recursively', () => {
    expect(
      toJson({ amount: 12345678901234567890n, hash: new Uint8Array([1, 171]), list: [1n, null] }),
    ).toEqual({ amount: '12345678901234567890', hash: '01ab', list: ['1', null] });
  });

  it('maps undefined to null', () => {
    expect(toJson(undefined)).toBeNull();
  });
});

describe('eventIndexFromId', () => {
  it('reads the index after the dash', () => {
    expect(eventIndexFromId('0004294967296-0000000003')).toBe(3);
  });

  it('falls back to 0 for an unexpected id', () => {
    expect(eventIndexFromId('weird')).toBe(0);
  });
});

describe('toCircleStatus', () => {
  it.each([
    [['Forming'], 'forming'],
    ['Active', 'active'],
    [['Completed'], 'completed'],
  ])('maps %j to %s', (input, expected) => {
    expect(toCircleStatus(input)).toBe(expected);
  });

  it('rejects an unknown variant', () => {
    expect(() => toCircleStatus(['Paused'])).toThrow(/Unknown group status/);
  });
});

describe('decodeEvent', () => {
  const group = contractAddress();
  const member = accountAddress();

  function rawEvent(overrides: Partial<rpc.Api.EventResponse> = {}): rpc.Api.EventResponse {
    return {
      id: '0000004294967296-0000000002',
      type: 'contract',
      ledger: 1234,
      ledgerClosedAt: '2026-12-23T10:00:00Z',
      transactionIndex: 1,
      operationIndex: 0,
      inSuccessfulContractCall: true,
      txHash: 'abc',
      contractId: new Contract(group),
      topic: [xdr.ScVal.scvSymbol('member_joined'), Address.fromString(member).toScVal()],
      value: nativeToScVal(
        { position: 1, stake: 1_000_000_000n },
        { type: { position: ['symbol', 'u32'], stake: ['symbol', 'i128'] } },
      ),
      ...overrides,
    } as rpc.Api.EventResponse;
  }

  it('decodes name, topics and data to JSON', () => {
    expect(decodeEvent(rawEvent())).toEqual({
      id: '0000004294967296-0000000002',
      contractAddress: group,
      name: 'member_joined',
      topics: [member],
      data: { position: 1, stake: '1000000000' },
      ledger: 1234,
      ledgerClosedAt: new Date('2026-12-23T10:00:00Z'),
      txHash: 'abc',
      eventIndex: 2,
    });
  });

  it('skips events from failed calls', () => {
    expect(decodeEvent(rawEvent({ inSuccessfulContractCall: false }))).toBeNull();
  });

  it('skips events without a name', () => {
    expect(decodeEvent(rawEvent({ topic: [] }))).toBeNull();
  });
});

describe('eventFilters', () => {
  it('splits contract ids into filters of five', () => {
    const ids = Array.from({ length: 12 }, () => contractAddress());
    const filters = eventFilters(ids);

    expect(filters.map((f) => f.contractIds?.length)).toEqual([5, 5, 2]);
    expect(filters.every((f) => f.type === 'contract')).toBe(true);
  });

  it('refuses more than 25 contracts', () => {
    const ids = Array.from({ length: 26 }, () => contractAddress());
    expect(() => eventFilters(ids)).toThrow(/At most 25/);
  });
});
