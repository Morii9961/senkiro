import {
  asSyncCursor,
  compareSyncOps,
  resolveSyncOps,
  type SyncOpLogEntry,
} from '@senkiro/contracts';
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createManagedDriver } from '../src/driver.ts';
import {
  appendSyncOperation,
  bindSyncAccount,
  clearSyncBinding,
  completeLegacyTicketOps,
  createJourneyDb,
  ensureInstallationId,
  initializeJourneySchema,
  JourneyRepository,
  type LocalDbConnection,
  type LocalDbDriver,
  markOpsSynced,
  readSyncBinding,
  rekeySharedOps,
  repairFutureClock,
  resetSyncProgress,
  saveSyncCursor,
  syncOpLog,
} from '../src/index.ts';
import { openNodeLocalDb } from '../src/node.ts';
import { createWasmTransport } from '../src/wasm.ts';
import { rideFacts, rideId, START, syncOp, ticket, ticketId } from './sync-fixtures.ts';

const CURSOR = asSyncCursor('c1_test');
const CLIENT = 'fresh_node';
let driver: LocalDbDriver;

beforeEach(async () => {
  driver = await openNodeLocalDb();
  await initializeJourneySchema(driver);
});
afterEach(() => driver.close());

const seed = (ops: SyncOpLogEntry[]) => createJourneyDb(driver).insert(syncOpLog).values(ops);
const readLog = async () =>
  (await createJourneyDb(driver).select().from(syncOpLog)).sort(compareSyncOps);
const inTransaction = <T>(work: (connection: LocalDbConnection) => Promise<T>) =>
  driver.transaction(work);
const contents = async () =>
  (await driver.execute('SELECT * FROM sync_oplog ORDER BY op_id')).concat(
    await driver.execute('SELECT * FROM sync_state ORDER BY key'),
  );

/** Runs `work` with a statement that fails after some rows were already changed. */
async function failsWithoutTrace(
  trigger: string,
  work: (connection: LocalDbConnection) => Promise<unknown>,
) {
  const before = await contents();
  await driver.execute(
    `CREATE TEMP TRIGGER fail ${trigger} BEGIN SELECT RAISE(ABORT, 'interrupted'); END`,
  );
  await expect(inTransaction(work)).rejects.toMatchObject({
    cause: { message: expect.stringContaining('interrupted') },
  });
  await driver.execute('DROP TRIGGER fail');
  expect(await contents()).toEqual(before);
  // The same work succeeds afterwards.
  await inTransaction(work);
  expect(await contents()).not.toEqual(before);
}

describe('installation ID', () => {
  it('is generated once, before the store opens, and differs between installations', async () => {
    const other = await openNodeLocalDb();
    const id = await ensureInstallationId(other);
    expect(id).toMatch(/^[0-9a-f]{32}$/);
    expect(await ensureInstallationId(other)).toBe(id);
    expect(await ensureInstallationId(driver)).not.toBe(id);
    const repository = await JourneyRepository.open(other, { nodeId: id, now: () => START });
    const { ride, segments, visits } = rideFacts(rideId('a'));
    const op = await repository.recordRide({
      ride,
      segments,
      visits: visits.map(({ municipalityCode: _code, ...visit }) => visit),
    });
    expect(op.opId).toBe(`upsert:${START}-0-${id}`);
    await other.close();
  });

  it('is added to a database of the previous app version, whose data stays', async () => {
    await seed([syncOp(1, 'ride', rideId('a'), rideFacts(rideId('a')))]);
    const before = await readLog();
    await driver.execute('DROP TABLE sync_state');
    await ensureInstallationId(driver);
    expect(await readLog()).toEqual(before);
    expect(await driver.execute('PRAGMA user_version')).toEqual([[2]]);
  });

  it('never leaves in a backup and survives restoring one, unlike account and cursor', async () => {
    const id = await ensureInstallationId(driver);
    const other = await openNodeLocalDb();
    const otherId = await ensureInstallationId(other);
    const accountId = 'account-that-must-not-leak';
    const bind = async (target: LocalDbDriver) => {
      await target.transaction(async (connection) => {
        await bindSyncAccount(connection, accountId);
        await saveSyncCursor(connection, CURSOR);
      });
    };
    await bind(driver);
    await bind(other);
    const repository = await JourneyRepository.open(other, { nodeId: otherId });
    const file = await other.exportSQLite();
    const json = await repository.exportJSON();
    for (const text of [Buffer.from(file).toString('latin1'), json]) {
      expect(text).not.toContain(accountId);
      expect(text).not.toContain(otherId);
      expect(text).not.toContain(CURSOR);
    }

    await driver.importSQLite(file);
    expect(await readSyncBinding(driver)).toBeNull();
    expect(await ensureInstallationId(driver)).toBe(id);

    await bind(driver);
    await (await JourneyRepository.open(driver, { nodeId: id })).importJSON(json);
    expect(await readSyncBinding(driver)).toBeNull();
    expect(await ensureInstallationId(driver)).toBe(id);
    await other.close();
  });

  it('accepts a copied database file but not its identity', async () => {
    const id = await ensureInstallationId(driver);
    const sqlite = await sqlite3InitModule();
    const db = new sqlite.oo1.DB(':memory:');
    const copied = createManagedDriver(createWasmTransport(sqlite, db), 'memory');
    const copiedId = await ensureInstallationId(copied);
    await copied.transaction((connection) => bindSyncAccount(connection, 'someone'));
    // Not `exportSQLite`, which leaves the identity out: the bytes of the file itself.
    const bytes = sqlite.capi.sqlite3_js_db_export(db);
    expect(Buffer.from(bytes).toString('latin1')).toContain(copiedId);
    await driver.importSQLite(bytes);
    expect(await ensureInstallationId(driver)).toBe(id);
    expect(await readSyncBinding(driver)).toBeNull();
    await copied.close();
  });
});

describe('account binding', () => {
  const synced = '2026-06-02T00:00:00.000Z';
  beforeEach(async () => {
    await seed([
      syncOp(1, 'ride', rideId('a'), rideFacts(rideId('a')), { syncedAt: synced }),
      syncOp(2, 'ride', rideId('a'), null, { syncedAt: synced }),
    ]);
    await inTransaction(async (connection) => {
      await bindSyncAccount(connection, 'first');
      await markOpsSynced(
        connection,
        (await readLog0(connection)).map(({ opId }) => opId),
        synced,
      );
      await saveSyncCursor(connection, CURSOR);
    });
  });
  const readLog0 = (connection: LocalDbConnection) =>
    createJourneyDb(connection).select().from(syncOpLog);
  const markers = async () => (await readLog()).map(({ syncedAt }) => syncedAt);

  it('keeps its progress while the account stays the same', async () => {
    const { isNew, binding } = await inTransaction((c) => bindSyncAccount(c, 'first'));
    expect([isNew, binding.cursor]).toEqual([false, CURSOR]);
    expect(await markers()).toEqual([synced, synced]);
  });

  it('starts over for another account, after a deletion and for a lost cursor', async () => {
    const log = (await readLog()).map((op) => ({ ...op, syncedAt: null }));
    const { isNew, binding } = await inTransaction((c) => bindSyncAccount(c, 'second'));
    expect([isNew, binding.cursor]).toEqual([true, null]);
    expect(await readLog()).toEqual(log);
    await inTransaction((c) =>
      markOpsSynced(
        c,
        log.map(({ opId }) => opId),
        synced,
      ),
    );
    await inTransaction((c) => saveSyncCursor(c, CURSOR));
    await inTransaction(resetSyncProgress);
    expect(await readSyncBinding(driver)).toMatchObject({ accountId: 'second', cursor: null });
    expect(await markers()).toEqual([null, null]);
    await inTransaction((c) =>
      markOpsSynced(
        c,
        log.map(({ opId }) => opId),
        synced,
      ),
    );
    await inTransaction(clearSyncBinding);
    expect(await readSyncBinding(driver)).toBeNull();
    expect(await readLog()).toEqual(log);
  });

  it('changes completely or not at all', async () => {
    const lateUpdate = `BEFORE UPDATE ON sync_oplog WHEN OLD.op = 'delete'`;
    await failsWithoutTrace(lateUpdate, (c) => bindSyncAccount(c, 'second'));
    await inTransaction((c) => markOpsSynced(c, [`delete:${START + 2000}-0-node_a`], synced));
    await failsWithoutTrace(lateUpdate, clearSyncBinding);
  });
});

/** Two edits, an undo that names one of them, a deletion and a ticket. */
function history(nodeId: string): SyncOpLogEntry[] {
  const [a, b] = [rideId('a'), rideId('b')];
  const edit = syncOp(
    2,
    'ride',
    a,
    { ...rideFacts(a, { notes: 'x' }), action: 'edit' },
    { nodeId },
  );
  return [
    syncOp(1, 'ride', a, { ...rideFacts(a), action: 'confirm' }, { nodeId }),
    edit,
    syncOp(3, 'ride', a, { ...rideFacts(a), action: 'undo', reverses: edit.opId }, { nodeId }),
    syncOp(3, 'ride', b, rideFacts(b), { nodeId, counter: 9 }),
    syncOp(3, 'ticket', ticketId('t'), ticket(ticketId('t'), a), { nodeId, counter: 10 }),
    syncOp(4, 'ride', b, null, { nodeId }),
  ];
}

const meaning = (ops: SyncOpLogEntry[]) =>
  resolveSyncOps(ops).map(({ entityId, deleted, winner }) => [
    entityId,
    deleted,
    winner.payloadJson?.replace(/"reverses":"[^"]*"/, ''),
    winner.createdAt,
  ]);

describe('moving operations off a shared node ID', () => {
  it('keeps content and order, and undo entries still name their operation', async () => {
    const before = history('web_journey');
    await seed(before);
    expect(await inTransaction((c) => rekeySharedOps(c, CLIENT))).toBe(before.length);
    const after = await readLog();
    expect(after.map(({ hlc }) => hlc)).toEqual(
      before.map(({ hlc }) => hlc.replace('web_journey', CLIENT)),
    );
    expect(after.map(({ opId }) => opId)).toEqual(
      before.map(({ opId }) => opId.replace('web_journey', CLIENT)),
    );
    expect(after.map(({ createdAt, entityId, op }) => [createdAt, entityId, op])).toEqual(
      before.map(({ createdAt, entityId, op }) => [createdAt, entityId, op]),
    );
    expect(meaning(after)).toEqual(meaning(before));
    expect(JSON.parse(after[2]?.payloadJson as string).reverses).toBe(after[1]?.opId);
    expect(await inTransaction((c) => rekeySharedOps(c, CLIENT))).toBe(0);
  });

  it('leaves synced operations and those of other nodes alone', async () => {
    const ops = [
      syncOp(1, 'ride', rideId('a'), rideFacts(rideId('a')), {
        nodeId: 'web_journey',
        syncedAt: '2026-06-02T00:00:00.000Z',
      }),
      syncOp(2, 'ride', rideId('a'), null, { nodeId: 'someone_else' }),
    ];
    await seed(ops);
    expect(await inTransaction((c) => rekeySharedOps(c, CLIENT))).toBe(0);
    expect(await readLog()).toEqual(ops);
  });

  it('changes everything or nothing', async () => {
    await seed(history('web_journey'));
    await failsWithoutTrace(`BEFORE UPDATE ON sync_oplog WHEN OLD.op = 'delete'`, (c) =>
      rekeySharedOps(c, CLIENT),
    );
  });
});

describe('repairing a clock that ran ahead', () => {
  const now = START + 10_000;
  const YEAR = 365 * 86_400_000;
  const ahead = (ops: SyncOpLogEntry[]) =>
    ops.map((op) => {
      const hlc = op.hlc.replace(/^\d+/, (time) => String(Number(time) + YEAR));
      return {
        ...op,
        hlc,
        opId: `${op.op}:${hlc}`,
        payloadJson:
          op.payloadJson?.replace(
            /"reverses":"upsert:(\d+)/,
            (_all, time) => `"reverses":"upsert:${Number(time) + YEAR}`,
          ) ?? null,
      };
    });

  it('moves future operations to now without changing what they amount to', async () => {
    const early = syncOp(5, 'ride', rideId('b'), rideFacts(rideId('b')), { counter: 3 });
    const late = ahead(history('device'));
    await seed([early, ...late]);
    const before = meaning([early, ...late]);
    expect(await inTransaction((c) => repairFutureClock(c, CLIENT, now))).toBe(late.length);
    const after = await readLog();
    expect(after.map(({ hlc }) => hlc)).toEqual([
      early.hlc,
      ...late.map((_op, index) => `${now}-${index}-${CLIENT}`),
    ]);
    expect(meaning(after)).toEqual(before);
    expect(JSON.parse(after[3]?.payloadJson as string).reverses).toBe(after[2]?.opId);
    // New operations continue from the present and no longer inherit the future.
    const next = await inTransaction((c) =>
      appendSyncOperation(
        createJourneyDb(c),
        'device',
        now + 5,
        'ride',
        rideId('b'),
        null,
        'delete',
      ),
    );
    expect(next.hlc).toBe(`${now + 5}-0-device`);
  });

  it('places them after the rest of the log even where that is slightly ahead', async () => {
    const recent = syncOp(60, 'ride', rideId('a'), rideFacts(rideId('a')), { counter: 4 });
    await seed([recent, ...ahead([syncOp(1, 'ride', rideId('a'), null)])]);
    await inTransaction((c) => repairFutureClock(c, CLIENT, now));
    expect((await readLog()).map(({ hlc }) => hlc)).toEqual([
      recent.hlc,
      `${START + 60_000}-5-${CLIENT}`,
    ]);
  });

  it('waits when an operation the server accepted is itself in the future', async () => {
    const [accepted, waiting] = ahead(history('device')) as [SyncOpLogEntry, SyncOpLogEntry];
    await seed([{ ...accepted, syncedAt: '2026-06-02T00:00:00.000Z' }, waiting]);
    expect(await inTransaction((c) => repairFutureClock(c, CLIENT, now))).toBe(0);
  });

  it('changes everything or nothing', async () => {
    await seed(ahead(history('device')));
    await failsWithoutTrace(`BEFORE UPDATE ON sync_oplog WHEN OLD.op = 'delete'`, (c) =>
      repairFutureClock(c, CLIENT, now),
    );
  });
});

describe('ticket operations from schema version 1', () => {
  it('gain the columns their rows gained, and nothing else changes', async () => {
    const t = ticketId('t');
    const full = ticket(t, null);
    const { fareProductKind: _a, face: _b, partSet: _c, ...old } = full;
    const complete = syncOp(3, 'ticket', t, { action: 'collect', ticket: full });
    await seed([
      syncOp(1, 'ticket', t, old),
      syncOp(2, 'ticket', t, { action: 'collect', ticket: old }),
      complete,
    ]);
    expect(await inTransaction(completeLegacyTicketOps)).toBe(2);
    const log = await readLog();
    expect(JSON.parse(log[0]?.payloadJson as string)).toEqual(full);
    expect(JSON.parse(log[1]?.payloadJson as string)).toEqual({ action: 'collect', ticket: full });
    expect(log[2]).toEqual(complete);
    expect(await inTransaction(completeLegacyTicketOps)).toBe(0);
  });
});
