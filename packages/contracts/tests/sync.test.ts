import { describe, expect, it } from 'vitest';
import {
  asSyncCursor,
  ContractViolationError,
  checkSyncOp,
  compareHlc,
  compareSyncOps,
  isHlcTooFarAhead,
  isRetryableSyncRejection,
  isSameSyncOp,
  makeLocalizedNames,
  parseAccountDeletionRequest,
  parseSyncPullRequest,
  parseSyncPullResponse,
  parseSyncPushRequest,
  parseSyncPushResponse,
  type RideUpsertPayload,
  readHlcTimestamp,
  readSyncEntityState,
  resolveSyncOps,
  SYNC_MAX_FUTURE_SKEW_MS,
  SYNC_MAX_PAYLOAD_LENGTH,
  SYNC_MAX_PULL_LIMIT,
  SYNC_MAX_PUSH_OPS,
  SYNC_REJECTION_CODES,
  type SyncOpLogEntry,
  type SyncPullRequest,
} from '../src/index.ts';
import { testProvenance, ticket } from './fixtures.ts';

const NOW = Date.parse('2026-12-22T00:00:00Z');
const RIDE = 'sk:ride:jp:test-ride' as const;
const TICKET = 'sk:ticket:jp:test-ticket' as const;

function ridePayload(overrides: Record<string, unknown> = {}): RideUpsertPayload {
  return {
    ride: {
      id: RIDE,
      externalIds: {},
      names: makeLocalizedNames(),
      provenance: { ...testProvenance, dataNature: 'manual-verified' },
      validFrom: null,
      validTo: null,
      travelDate: '2026-12-01',
      originStationId: 'sk:station:jp:test-a',
      destinationStationId: 'sk:station:jp:test-b',
      segmentIds: ['sk:segment:jp:test-ab'],
      lineId: null,
      vehicleSeriesId: null,
      trainNumber: null,
      farePaidYen: null,
      notes: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
    segments: [
      {
        rideId: RIDE,
        segmentId: 'sk:segment:jp:test-ab',
        direction: 'forward',
        operatingKm: null,
      },
    ],
    visits: [
      {
        rideId: RIDE,
        stationId: 'sk:station:jp:test-a',
        visitKind: 'boarded',
        municipalityCode: '99999',
      },
      {
        rideId: RIDE,
        stationId: 'sk:station:jp:test-b',
        visitKind: 'passed_through',
        municipalityCode: null,
      },
    ],
    municipalityVisits: [
      {
        municipalityCode: '99999',
        names: makeLocalizedNames(),
        prefectureCode: '99',
        firstVisitedAt: '2026-12-01',
        triggeredByRideId: RIDE,
      },
    ],
    ...overrides,
  } as RideUpsertPayload;
}

function op(overrides: Partial<SyncOpLogEntry> = {}): SyncOpLogEntry {
  const hlc = overrides.hlc ?? `${NOW}-0-node_a`;
  const operation = overrides.op ?? 'upsert';
  return {
    opId: `${operation}:${hlc}`,
    hlc,
    entityType: 'ride',
    entityId: RIDE,
    op: operation,
    payloadJson: operation === 'delete' ? null : JSON.stringify(ridePayload()),
    syncedAt: null,
    createdAt: '2026-12-22T00:00:00.000Z',
    ...overrides,
  };
}

function violation(fn: () => unknown): ContractViolationError {
  try {
    fn();
  } catch (error) {
    if (error instanceof ContractViolationError) {
      return error;
    }
    throw error;
  }
  throw new Error('expected a ContractViolationError');
}

/** Deterministic shuffle, so a failure can be reproduced from its seed. */
function shuffled<T>(items: readonly T[], seed: number): T[] {
  const result = [...items];
  let state = seed;
  for (let index = result.length - 1; index > 0; index -= 1) {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    const other = state % (index + 1);
    [result[index], result[other]] = [result[other] as T, result[index] as T];
  }
  return result;
}

describe('compareHlc', () => {
  it('orders counters numerically where string order is wrong', () => {
    const nine = `${NOW}-9-node_a`;
    const ten = `${NOW}-10-node_a`;
    expect(ten < nine).toBe(true);
    expect(compareHlc(nine, ten)).toBe(-1);
    expect(compareHlc(ten, nine)).toBe(1);
  });

  it('orders millisecond and ISO times on one axis where string order is wrong', () => {
    const iso = '2026-12-22T00:00:00.000Z-0-node_a';
    const later = `${NOW + 1}-0-node_a`;
    expect(later < iso).toBe(true);
    expect(compareHlc(iso, later)).toBe(-1);
    expect(compareHlc('999-0-node_a', '1000-0-node_a')).toBe(-1);
    expect('999-0-node_a' < '1000-0-node_a').toBe(false);
  });

  it('treats notations of one instant as equal and honours UTC offsets', () => {
    expect(compareHlc(`${NOW}-3-node_a`, '2026-12-22T00:00:00.000Z-03-node_a')).toBe(0);
    expect(compareHlc('2026-12-22T09:00:00+09:00-0-n', '2026-12-22T00:00Z-0-n')).toBe(0);
    expect(compareHlc('2026-12-21T19:00:00-05:00-0-n', `${NOW}-0-n`)).toBe(0);
  });

  it('breaks ties by node ID code points, not by locale', () => {
    expect(compareHlc('1-0-B', '1-0-a')).toBe(-1);
    expect(compareHlc('1-0-a_', '1-0-aa')).toBe(-1);
    expect(compareHlc('1-0-a', '1-0-a1')).toBe(-1);
  });

  it('is a strict total order over mixed notations', () => {
    const clocks = [
      '999-0-a',
      '1000-0-a',
      `${NOW - 1}-10-a`,
      `${NOW}-2-a`,
      '2026-12-22T00:00:00Z-2-b',
      `${NOW}-10-a`,
      '2026-12-22T00:00:00.001Z-0-a',
    ];
    for (let seed = 1; seed <= 20; seed += 1) {
      expect(shuffled(clocks, seed).sort(compareHlc)).toEqual(clocks);
    }
  });

  it('refuses malformed clocks instead of guessing an order', () => {
    for (const bad of [
      '',
      'not-a-clock',
      '-0-a',
      `${NOW}-0`,
      '2026-02-30T00:00:00Z-0-a',
      '2026-12-22T24:00:00Z-0-a',
      '2026-12-22T1:00Z-0-a',
      `${NOW}-99999999999999999999-a`,
      '99999999999999999999-0-a',
    ]) {
      expect(readHlcTimestamp(bad), bad).toBeNull();
      expect(violation(() => compareHlc(bad, `${NOW}-0-a`)).code, bad).toBe('INVALID_SYNC_OP');
    }
  });
});

describe('resolveSyncOps', () => {
  const history: SyncOpLogEntry[] = [
    op({ hlc: `${NOW}-9-node_a` }),
    op({ hlc: `${NOW}-10-node_b` }),
    op({ hlc: '2026-12-22T00:00:00.000Z-10-node_a' }),
    op({ hlc: `${NOW - 5}-0-node_c`, op: 'delete' }),
    op({ hlc: `${NOW}-1-node_a`, entityId: 'sk:ride:jp:test-gone' }),
    op({ hlc: `${NOW}-2-node_b`, entityId: 'sk:ride:jp:test-gone', op: 'delete' }),
    op({ hlc: `${NOW}-1-node_b`, entityId: 'sk:ride:jp:test-gone' }),
    op({
      hlc: `${NOW}-4-node_a`,
      entityType: 'ticket',
      entityId: TICKET,
      payloadJson: JSON.stringify(ticket()),
    }),
  ];
  const expected = resolveSyncOps(history);

  it('keeps the last writer per entity and a tombstone for deletions', () => {
    expect(
      expected.map(({ entityType, entityId, deleted, winner }) => [
        entityType,
        entityId,
        deleted,
        winner.hlc,
      ]),
    ).toEqual([
      ['ride', 'sk:ride:jp:test-gone', true, `${NOW}-2-node_b`],
      ['ride', RIDE, false, `${NOW}-10-node_b`],
      ['ticket', TICKET, false, `${NOW}-4-node_a`],
    ]);
  });

  it('does not depend on arrival order', () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      expect(resolveSyncOps(shuffled(history, seed)), `seed ${seed}`).toEqual(expected);
    }
  });

  it('does not change when operations are repeated, even with another syncedAt', () => {
    const synced = history.map((entry) => ({ ...entry, syncedAt: '2026-12-22T01:00:00.000Z' }));
    for (let seed = 1; seed <= 50; seed += 1) {
      expect(resolveSyncOps(shuffled([...history, ...synced], seed))).toEqual(expected);
    }
    expect(expected[0]?.winner).not.toHaveProperty('syncedAt');
  });

  it('can be built up in steps, split anywhere and in any order', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const order = shuffled(history, seed);
      let state = resolveSyncOps([]);
      for (let start = 0; start < order.length; start += (seed % 3) + 1) {
        const batch = order.slice(start, start + (seed % 3) + 1);
        state = resolveSyncOps([...state.map(({ winner }) => winner), ...batch]);
      }
      expect(state, `seed ${seed}`).toEqual(expected);
    }
  });

  it('keeps a deleted entity deleted when an older edit arrives late', () => {
    const deletion = op({ hlc: `${NOW}-5-node_a`, op: 'delete' });
    const late = op({ hlc: `${NOW - 86_400_000}-0-node_b` });
    const [entity] = resolveSyncOps([deletion, late]);
    expect(entity).toMatchObject({ deleted: true, winner: { opId: deletion.opId } });
    // Without the tombstone the same late edit would revive the ride.
    expect(resolveSyncOps([late])[0]?.deleted).toBe(false);
  });

  it('lets a later edit revive a deleted entity', () => {
    const deletion = op({ hlc: `${NOW}-5-node_a`, op: 'delete' });
    const later = op({ hlc: `${NOW}-6-node_b` });
    expect(resolveSyncOps([later, deletion])[0]).toMatchObject({ deleted: false });
  });

  it('breaks equal HLCs by opId, so every replica picks the same winner', () => {
    const hlc = `${NOW}-0-shared`;
    const first = op({ hlc, opId: `delete:${hlc}`, op: 'delete' });
    const second = op({ hlc, opId: `upsert:${hlc}` });
    expect(compareSyncOps(first, second)).toBe(-1);
    expect(resolveSyncOps([first, second])).toEqual(resolveSyncOps([second, first]));
    expect(resolveSyncOps([first, second])[0]?.winner.opId).toBe(second.opId);
  });

  it('refuses one opId naming two operations in either order', () => {
    const original = op();
    const forged = { ...original, entityId: 'sk:ride:jp:test-other' };
    expect(isSameSyncOp(original, forged)).toBe(false);
    for (const ops of [
      [original, forged],
      [forged, original],
    ]) {
      expect(violation(() => resolveSyncOps(ops)).code).toBe('INVALID_SYNC_OP');
    }
  });

  it('refuses a malformed clock', () => {
    expect(() => resolveSyncOps([op({ hlc: 'broken' })])).toThrow(/malformed HLC/);
  });
});

describe('payloads written by local code', () => {
  it('reads the same ride facts from every journal variant', () => {
    const facts = readSyncEntityState(op());
    expect(facts.kind).toBe('ride');
    const { ride, segments, visits } = ridePayload();
    for (const journal of [
      { action: 'confirm' },
      { action: 'confirm', confirmation: { key: 'k', submitted: '{}', rideIds: [RIDE] } },
      { action: 'edit', before: { ride, segments, visits, municipalities: [] } },
      { action: 'undo', reverses: `upsert:${NOW}-0-node_a` },
    ]) {
      const payloadJson = JSON.stringify(ridePayload(journal));
      expect(readSyncEntityState(op({ payloadJson })), journal.action).toEqual(facts);
    }
  });

  it('reads bare and collected tickets, keeping connection coverage as is', () => {
    const entry = { entityType: 'ticket', entityId: TICKET } as const;
    const bare = readSyncEntityState(op({ ...entry, payloadJson: JSON.stringify(ticket()) }));
    expect(bare).toEqual({ kind: 'ticket', ticket: ticket(), connectionCoverage: null });
    const connectionCoverage = { version: 1 };
    const collected = { action: 'collect', ticket: ticket(), connectionCoverage };
    expect(readSyncEntityState(op({ ...entry, payloadJson: JSON.stringify(collected) }))).toEqual({
      kind: 'ticket',
      ticket: ticket(),
      connectionCoverage,
    });
  });

  it('treats a delete as a tombstone with or without an undo journal', () => {
    const journal = JSON.stringify({ action: 'undo', reverses: 'upsert:1-0-a' });
    for (const payloadJson of [null, journal]) {
      expect(readSyncEntityState(op({ op: 'delete', payloadJson }))).toEqual({ kind: 'tombstone' });
    }
  });

  it('refuses entity types that no local code writes', () => {
    for (const entityType of ['ride_segment', 'visited_station', 'municipality_visit'] as const) {
      expect(checkSyncOp(op({ entityType }), NOW), entityType).toMatchObject({
        code: 'UNSUPPORTED_ENTITY_TYPE',
      });
    }
  });
});

describe('checkSyncOp', () => {
  it('accepts well-formed operations of any age', () => {
    expect(checkSyncOp(op(), NOW)).toBeNull();
    expect(checkSyncOp(op({ hlc: '1000-0-node_a' }), NOW)).toBeNull();
    expect(checkSyncOp(op({ op: 'delete' }), NOW)).toBeNull();
  });

  it('tolerates a fast clock up to the documented limit only', () => {
    const edge = NOW + SYNC_MAX_FUTURE_SKEW_MS;
    expect(isHlcTooFarAhead(`${edge}-0-a`, NOW)).toBe(false);
    expect(checkSyncOp(op({ hlc: `${edge}-0-a` }), NOW)).toBeNull();
    const ahead = op({ hlc: `${edge + 1}-0-a` });
    expect(checkSyncOp(ahead, NOW)?.code).toBe('CLOCK_TOO_FAR_AHEAD');
    // The identical operation is accepted once real time has caught up.
    expect(checkSyncOp(ahead, NOW + 1)).toBeNull();
    expect(SYNC_REJECTION_CODES.filter(isRetryableSyncRejection)).toEqual(['CLOCK_TOO_FAR_AHEAD']);
  });

  it('classifies malformed operations without throwing', () => {
    for (const bad of [
      null,
      'op',
      op({ hlc: 'broken' }),
      op({ opId: ' ' }),
      op({ op: 'patch' as never }),
      op({ createdAt: '2026-12-22' }),
      { ...op(), payloadJson: {} },
    ]) {
      expect(checkSyncOp(bad, NOW)?.code).toBe('MALFORMED_OP');
    }
  });

  it('classifies payloads that do not match the operation', () => {
    const { ride } = ridePayload();
    for (const payloadJson of [
      null,
      '{',
      '[]',
      JSON.stringify({ ride }),
      JSON.stringify(ridePayload({ ride: { ...ride, id: 'sk:ride:jp:test-other' } })),
      JSON.stringify(ridePayload({ ride: { ...ride, travelDate: '2026-02-30' } })),
      JSON.stringify(
        ridePayload({
          visits: [
            {
              rideId: RIDE,
              stationId: 'sk:station:jp:test-b',
              visitKind: 'passed_through',
              municipalityCode: '99999',
            },
          ],
        }),
      ),
    ]) {
      expect(checkSyncOp(op({ payloadJson }), NOW)?.code, String(payloadJson)).toBe(
        'INVALID_PAYLOAD',
      );
    }
    expect(
      checkSyncOp(op({ payloadJson: ' '.repeat(SYNC_MAX_PAYLOAD_LENGTH + 1) }), NOW)?.code,
    ).toBe('PAYLOAD_TOO_LARGE');
  });

  it('keeps invariant 5: a ticket with a barcode never reaches the server log', () => {
    const forged = JSON.stringify({ action: 'collect', ticket: ticket({ allowsBarcode: true }) });
    expect(
      checkSyncOp(op({ entityType: 'ticket', entityId: TICKET, payloadJson: forged }), NOW),
    ).toMatchObject({ code: 'INVALID_PAYLOAD', message: expect.stringMatching(/allowsBarcode/) });
  });

  it('keeps synthetic self-check rides on the device', () => {
    const { ride } = ridePayload();
    const payloadJson = JSON.stringify(
      ridePayload({ ride: { ...ride, provenance: testProvenance } }),
    );
    expect(checkSyncOp(op({ payloadJson }), NOW)?.code).toBe('SYNTHETIC_RECORD');
  });
});

describe('push messages', () => {
  const request = { protocolVersion: 1, deviceId: 'device-1', ops: [op()] };

  it('validates the envelope but leaves each operation to checkSyncOp', () => {
    const mixed = { ...request, ops: [op(), { opId: 'bad-one', hlc: 7 }] };
    const parsed = parseSyncPushRequest(mixed);
    expect(parsed.ops.map((entry) => checkSyncOp(entry, NOW)?.code ?? null)).toEqual([
      null,
      'MALFORMED_OP',
    ]);
  });

  it('refuses a bad envelope', () => {
    for (const bad of [
      null,
      { ...request, protocolVersion: 2 },
      { ...request, deviceId: ' ' },
      { ...request, ops: [{ hlc: `${NOW}-0-a` }] },
      { ...request, ops: Array.from({ length: SYNC_MAX_PUSH_OPS + 1 }, () => op()) },
    ]) {
      expect(violation(() => parseSyncPushRequest(bad)).code).toBe('INVALID_SYNC_MESSAGE');
    }
  });

  it('requires one result per operation in request order', () => {
    const ops = [{ opId: 'a' }, { opId: 'b' }];
    const accepted = { opId: 'a', status: 'accepted' };
    const rejected = { opId: 'b', status: 'rejected', code: 'OP_ID_CONFLICT', message: 'x' };
    const serverTime = '2026-12-22T00:00:00.000Z';
    expect(
      parseSyncPushResponse({ results: [accepted, rejected], serverTime }, { ops }).results,
    ).toHaveLength(2);
    for (const results of [
      [accepted],
      [rejected, accepted],
      [accepted, { opId: 'b', status: 'rejected' }],
      [accepted, { ...rejected, code: 'SOMETHING_ELSE' }],
      [accepted, { opId: 'b', status: 'ignored' }],
    ]) {
      expect(() => parseSyncPushResponse({ results, serverTime }, { ops })).toThrow(
        ContractViolationError,
      );
    }
  });
});

describe('pull messages', () => {
  const start: SyncPullRequest = { protocolVersion: 1, deviceId: 'd', cursor: null, limit: 2 };
  const stored = { ...op(), syncedAt: '2026-12-22T00:00:01.000Z' };
  const page = { ops: [stored], nextCursor: 's1:7', hasMore: true };

  it('never accepts an HLC as a cursor, at compile time or at runtime', () => {
    // @ts-expect-error an HLC string is not a SyncCursor
    const wrong: SyncPullRequest = { ...start, cursor: op().hlc };
    expect(() => parseSyncPullRequest(wrong)).toThrow(/not an HLC/);
    expect(() => asSyncCursor(op().hlc)).toThrow(ContractViolationError);
    expect(() => asSyncCursor('')).toThrow(ContractViolationError);
    expect(parseSyncPullRequest({ ...start, cursor: 's1:7' }).cursor).toBe(asSyncCursor('s1:7'));
  });

  it('bounds the page size', () => {
    for (const limit of [0, 1.5, SYNC_MAX_PULL_LIMIT + 1]) {
      expect(() => parseSyncPullRequest({ ...start, limit }), String(limit)).toThrow(
        ContractViolationError,
      );
    }
  });

  it('delivers a late operation with an old clock after the cursor has moved on', () => {
    const late = { ...stored, ...op({ hlc: '1000-0-offline' }), syncedAt: stored.syncedAt };
    const next: SyncPullRequest = { ...start, cursor: asSyncCursor('s1:7') };
    const response = parseSyncPullResponse(
      { ops: [late], nextCursor: 's1:8', hasMore: false },
      next,
    );
    expect(compareHlc(late.hlc, stored.hlc)).toBe(-1);
    expect(response.ops[0]?.opId).toBe(late.opId);
    // It loses the merge, and it still had to be delivered.
    expect(resolveSyncOps([stored, ...response.ops])[0]?.winner.opId).toBe(stored.opId);
  });

  it('requires every page to make progress', () => {
    expect(parseSyncPullResponse(page, start).nextCursor).toBe('s1:7');
    expect(parseSyncPullResponse({ ops: [], nextCursor: null, hasMore: false }, start).ops).toEqual(
      [],
    );
    const later: SyncPullRequest = { ...start, cursor: asSyncCursor('s1:7') };
    for (const [response, request, message] of [
      [page, later, /advance the cursor/],
      [{ ...page, nextCursor: null }, start, /advance the cursor/],
      [{ ops: [], nextCursor: 's1:7', hasMore: true }, later, /non-empty page/],
      [{ ops: [], nextCursor: null, hasMore: false }, later, /request cursor/],
      [{ ...page, ops: [stored, stored] }, start, /repeats an opId/],
      [
        { ...page, ops: [stored, { ...stored, opId: 'b' }, { ...stored, opId: 'c' }] },
        start,
        /more than the limit/,
      ],
      [{ ...page, ops: [{ ...stored, syncedAt: null }] }, start, /syncedAt/],
      [{ ...page, ops: [{ ...stored, hlc: 'broken' }] }, start, /malformed HLC/],
      [{ ...page, nextCursor: stored.hlc }, start, /not an HLC/],
    ] as const) {
      expect(() => parseSyncPullResponse(response, request)).toThrow(message);
    }
  });
});

describe('account deletion', () => {
  it('needs an explicit account ID', () => {
    const request = { protocolVersion: 1, confirmAccountId: 'account-1' };
    expect(parseAccountDeletionRequest(request)).toEqual(request);
    for (const bad of [{ protocolVersion: 1 }, { ...request, confirmAccountId: '' }, {}]) {
      expect(() => parseAccountDeletionRequest(bad)).toThrow(ContractViolationError);
    }
  });
});
