import {
  asSyncCursor,
  parseSyncPullRequest,
  parseSyncPullResponse,
  parseSyncPushRequest,
  parseSyncPushResponse,
  SYNC_MAX_FUTURE_SKEW_MS,
  type SyncCursor,
  type SyncOpLogEntry,
  type SyncPushOpResult,
} from '@senkiro/contracts';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '../src/db/database.ts';
import { syncAccounts, syncDevices, syncOps, user } from '../src/db/schema.ts';
import { pullOps, pushOps } from '../src/sync/store.ts';
import { insertUser, NOW, openTestDatabase, rideId, rideOp, ridePayload } from './fixtures.ts';

let db: Database;
let close: () => Promise<void>;
let accountId: string;

beforeAll(async () => {
  ({ db, close } = await openTestDatabase());
});
afterAll(() => close());
beforeEach(async () => {
  accountId = await insertUser(db);
});

async function push(
  ops: readonly unknown[],
  { account = accountId, device = 'device-a', now = NOW } = {},
): Promise<SyncPushOpResult[]> {
  const request = parseSyncPushRequest({ protocolVersion: 1, deviceId: device, ops });
  const response = await pushOps(db, account, request, () => now);
  return parseSyncPushResponse(JSON.parse(JSON.stringify(response)), request).results;
}

async function pull(
  cursor: SyncCursor | null = null,
  { account = accountId, device = 'device-b', limit = 500, pageBytes = 1e9 } = {},
) {
  const request = parseSyncPullRequest({ protocolVersion: 1, deviceId: device, cursor, limit });
  const response = await pullOps(db, account, request, () => NOW, pageBytes);
  return parseSyncPullResponse(JSON.parse(JSON.stringify(response)), request);
}

async function pullAll(options: Parameters<typeof pull>[1] = {}): Promise<SyncOpLogEntry[]> {
  const ops: SyncOpLogEntry[] = [];
  let cursor: SyncCursor | null = null;
  for (;;) {
    const page = await pull(cursor, options);
    ops.push(...page.ops);
    cursor = page.nextCursor;
    if (!page.hasMore) {
      return ops;
    }
  }
}

const statuses = (results: SyncPushOpResult[]) =>
  results.map((result) => (result.status === 'rejected' ? result.code : result.status));
const withoutMarker = (ops: readonly SyncOpLogEntry[]) =>
  ops.map((op) => ({ ...op, syncedAt: null }));

describe('push', () => {
  it('returns every operation character for character, tombstones included', async () => {
    const id = rideId('verbatim');
    const payload = JSON.stringify(
      ridePayload(id, { notes: '大阪 → 京都 "\\ \u{1f683} é e\u0301' }),
    );
    const ops = [
      // Key order, spacing and number notation are part of the text that must survive.
      rideOp({ entityId: id, payloadJson: ` ${payload.replace(':null', ' : null')}\n` }),
      rideOp({ entityId: id, createdAt: '2026-12-21T09:00:00+09:00' }),
      rideOp({ entityId: id, op: 'delete' }),
      rideOp({ entityId: id, op: 'delete', payloadJson: '{"action":"undo","reverses":"x"}' }),
    ];
    expect(statuses(await push(ops))).toEqual(['accepted', 'accepted', 'accepted', 'accepted']);
    const pulled = await pullAll();
    expect(withoutMarker(pulled)).toEqual(ops);
    expect(pulled.every(({ syncedAt }) => syncedAt === new Date(NOW).toISOString())).toBe(true);
  });

  it('answers a resend with duplicate and stores nothing twice', async () => {
    const ops = [rideOp(), rideOp()];
    await push(ops);
    expect(statuses(await push([...ops, rideOp()]))).toEqual([
      'duplicate',
      'duplicate',
      'accepted',
    ]);
    expect(statuses(await push([...ops].reverse(), { device: 'device-c' }))).toEqual([
      'duplicate',
      'duplicate',
    ]);
    expect(await pullAll()).toHaveLength(3);
  });

  it('refuses other content under a known opId and keeps the stored operation', async () => {
    const original = rideOp();
    const altered = { ...original, payloadJson: original.payloadJson?.replace('test-a', 'test-c') };
    await push([original]);
    expect(statuses(await push([altered, rideOp()]))).toEqual(['OP_ID_CONFLICT', 'accepted']);
    expect(withoutMarker(await pullAll())[0]).toEqual(original);

    const twin = rideOp();
    expect(
      statuses(await push([twin, { ...twin }, { ...twin, createdAt: '2026-12-20T00:00:00Z' }])),
    ).toEqual(['accepted', 'duplicate', 'OP_ID_CONFLICT']);
  });

  it('judges each operation on its own', async () => {
    const id = rideId('synthetic');
    const synthetic = ridePayload(id);
    synthetic.ride.provenance = { ...synthetic.ride.provenance, dataNature: 'synthetic' };
    const good = rideOp();
    const results = await push([
      { opId: 'broken' },
      rideOp({ hlc: `${NOW + SYNC_MAX_FUTURE_SKEW_MS + 1}-0-node_a` }),
      rideOp({ entityType: 'ride_segment' }),
      rideOp({ payloadJson: '{' }),
      rideOp({ payloadJson: `"${'x'.repeat(1_000_000)}"` }),
      rideOp({ entityId: id, payloadJson: JSON.stringify(synthetic) }),
      good,
    ]);
    expect(statuses(results)).toEqual([
      'MALFORMED_OP',
      'CLOCK_TOO_FAR_AHEAD',
      'UNSUPPORTED_ENTITY_TYPE',
      'INVALID_PAYLOAD',
      'PAYLOAD_TOO_LARGE',
      'SYNTHETIC_RECORD',
      'accepted',
    ]);
    expect(withoutMarker(await pullAll())).toEqual([good]);
  });

  it('rejects text that a database behind it could not hold unchanged', async () => {
    const id = rideId('odd-text');
    const payloadJson = JSON.stringify(ridePayload(id, { notes: 'MARK' }));
    // Escaped inside the JSON text both are plain ASCII and travel safely.
    const escaped = rideOp({
      entityId: id,
      payloadJson: payloadJson.replace('MARK', '\\u0000\\udc00'),
    });
    const results = await push([
      rideOp({ entityId: id, payloadJson: payloadJson.replace('MARK', '\udc00') }),
      rideOp({ opId: 'nul\0' }),
      rideOp({ opId: 'lone\ud800' }),
      rideOp({ opId: 'x'.repeat(5000) }),
      escaped,
      rideOp({ op: 'delete', payloadJson: `${'['.repeat(1001)}${']'.repeat(1001)}` }),
      rideOp({ op: 'delete', payloadJson: JSON.stringify('["'.repeat(1001)) }),
    ]);
    expect(statuses(results)).toEqual([
      'MALFORMED_OP',
      'MALFORMED_OP',
      'MALFORMED_OP',
      'MALFORMED_OP',
      'accepted',
      'INVALID_PAYLOAD',
      'accepted',
    ]);
    expect(withoutMarker(await pullAll())[0]).toEqual(escaped);
  });

  it('still recognises a stored operation when the server clock was set back', async () => {
    const op = rideOp({ hlc: `${NOW}-7-node_a` });
    await push([op]);
    const past = NOW - 3 * SYNC_MAX_FUTURE_SKEW_MS;
    expect(statuses(await push([op, rideOp({ hlc: `${NOW}-8-node_a` })], { now: past }))).toEqual([
      'duplicate',
      'CLOCK_TOO_FAR_AHEAD',
    ]);
  });

  it('stores nothing for an account that no longer exists', async () => {
    await db.delete(user).where(eq(user.id, accountId));
    await expect(push([rideOp()])).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    await expect(pull()).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(
      await db.select().from(syncAccounts).where(eq(syncAccounts.accountId, accountId)),
    ).toEqual([]);
  });
});

describe('pull', () => {
  it('walks the whole log for every page size, in server order', async () => {
    const ops = Array.from({ length: 23 }, () => rideOp());
    await push(ops.slice(0, 9));
    await push(ops.slice(9));
    for (const limit of [1, 2, 7, 22, 23, 24]) {
      expect(withoutMarker(await pullAll({ limit })), `limit ${limit}`).toEqual(ops);
    }
    expect(withoutMarker(await pullAll({ pageBytes: 1 })), 'one per page').toEqual(ops);
    expect(withoutMarker(await pullAll({ pageBytes: 3000 })), 'a few per page').toEqual(ops);
  });

  it('returns the request cursor when there is nothing new, and only later operations after', async () => {
    expect(await pull()).toEqual({ ops: [], nextCursor: null, hasMore: false });
    await push([rideOp(), rideOp()]);
    const { nextCursor } = await pull();
    expect(await pull(nextCursor)).toEqual({ ops: [], nextCursor, hasMore: false });
    // Recorded offline months ago: an HLC cursor would never deliver it.
    const old = rideOp({ hlc: `${Date.parse('2026-03-01T00:00:00Z')}-0-node_b` });
    await push([old]);
    expect(withoutMarker((await pull(nextCursor)).ops)).toEqual([old]);
  });

  it('rejects cursors it did not issue for this log', async () => {
    await push([rideOp(), rideOp()]);
    const { nextCursor } = await pull();
    const other = await insertUser(db);
    await push([rideOp(), rideOp(), rideOp()], { account: other });
    await expect(pull(nextCursor, { account: other })).rejects.toMatchObject({
      code: 'INVALID_CURSOR',
    });
    for (const cursor of ['x', '2', `${nextCursor}0`, String(nextCursor).replace(/\d+$/, '0')]) {
      await expect(pull(asSyncCursor(cursor)), cursor).rejects.toMatchObject({
        code: 'INVALID_CURSOR',
      });
    }
    // What the restore instructions do: every client then starts over.
    await db
      .update(syncAccounts)
      .set({ logEpoch: 'f'.repeat(32) })
      .where(eq(syncAccounts.accountId, accountId));
    await expect(pull(nextCursor)).rejects.toMatchObject({ code: 'INVALID_CURSOR' });
    expect((await pull()).ops).toHaveLength(2);
  });
});

describe('accounts', () => {
  it('neither see nor influence each other, even with identical opIds', async () => {
    const other = await insertUser(db);
    const mine = rideOp();
    const theirs = { ...mine, createdAt: '2026-01-01T00:00:00Z' };
    expect(statuses(await push([mine]))).toEqual(['accepted']);
    expect(statuses(await push([theirs, rideOp()], { account: other }))).toEqual([
      'accepted',
      'accepted',
    ]);
    expect(withoutMarker(await pullAll())).toEqual([mine]);
    expect(withoutMarker(await pullAll({ account: other }))[0]).toEqual(theirs);
  });

  it('number their logs without gaps and list their own devices', async () => {
    await push([rideOp(), { opId: 'broken' }, rideOp()]);
    await push([rideOp()], { device: 'device-c' });
    await pull();
    const rows = await db.select().from(syncOps).where(eq(syncOps.accountId, accountId));
    expect(rows.map(({ seq }) => seq).sort()).toEqual([1, 2, 3]);
    const devices = await db.select().from(syncDevices).where(eq(syncDevices.accountId, accountId));
    expect(devices.map(({ deviceId }) => deviceId).sort()).toEqual([
      'device-a',
      'device-b',
      'device-c',
    ]);
  });
});
