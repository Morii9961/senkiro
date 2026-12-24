import { asSyncCursor, type SyncOpLogEntry } from '@senkiro/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  bindSyncAccount,
  buildJourneyBackup,
  createJourneyDb,
  ensureInstallationId,
  type JourneyBackup,
  JourneyRepository,
  type LocalDbDriver,
  mergePulledOps,
  readSyncBinding,
  reconcileLogWithTables,
  refreshSyncedMunicipalities,
  retryUnreadableOps,
  saveSyncCursor,
  syncOpLog,
} from '../src/index.ts';
import { openNodeLocalDb } from '../src/node.ts';
import { rideFacts, rideId, START, syncOp, ticket, ticketId } from './sync-fixtures.ts';

const SYNCED = '2026-06-02T00:00:00.000Z';
const NODE = 'this_device';
const NOW = START + 1_000_000;
let driver: LocalDbDriver;
let repository: JourneyRepository;

beforeEach(async () => {
  driver = await openNodeLocalDb();
  await ensureInstallationId(driver, () => NODE);
  repository = await JourneyRepository.open(driver, { nodeId: NODE, now: () => NOW });
});
afterEach(() => driver.close());

const merge = (ops: SyncOpLogEntry[]) =>
  driver.transaction((connection) => mergePulledOps(connection, ops, () => 'renamed'));
const contents = async (): Promise<JourneyBackup> => JSON.parse(await repository.exportJSON());
const expected = (log: SyncOpLogEntry[]) => JSON.parse(JSON.stringify(buildJourneyBackup(log)));

/** mulberry32 */
function createRandom(seed: number) {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const below = (limit: number) => Math.floor(next() * limit);
  return {
    below,
    pick: <T>(values: readonly T[]) => values[below(values.length)] as T,
    shuffle: <T>(values: readonly T[]) =>
      values
        .map((value) => [next(), value] as const)
        .sort(([a], [b]) => a - b)
        .map(([, value]) => value),
  };
}

function randomOps(random: ReturnType<typeof createRandom>, count: number): SyncOpLogEntry[] {
  const rides = ['a', 'b', 'c', 'd'].map(rideId);
  const tickets = ['t', 'u'].map(ticketId);
  return Array.from({ length: count }, (_unused, index) => {
    const at = { nodeId: `node_${random.below(3)}`, counter: index, syncedAt: SYNCED };
    const tick = random.below(5);
    const kind = random.below(10);
    if (kind < 6) {
      const id = random.pick(rides);
      const facts = rideFacts(
        id,
        { travelDate: `2026-05-0${1 + random.below(4)}`, notes: `note ${index}` },
        {
          municipality: random.pick([null, `name ${index}`]),
          dataNature: random.pick(['unknown', 'unknown', 'synthetic']),
        },
      );
      // Passes the contract and not the database, like an operation of a newer app version.
      return syncOp(tick, 'ride', id, kind === 0 ? { ...facts, segments: [] } : facts, at);
    }
    if (kind === 6) {
      return syncOp(tick, 'ride', random.pick(rides), null, at);
    }
    const id = random.pick(tickets);
    return kind === 7
      ? syncOp(tick, 'ticket', id, null, at)
      : syncOp(
          tick,
          'ticket',
          id,
          { action: 'collect', ticket: ticket(id, random.pick([null, ...rides])) },
          at,
        );
  });
}

describe('merging pulled operations', () => {
  it('ends where the whole log does, for any order, pages and repetitions', {
    timeout: 30_000,
  }, async () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const random = createRandom(seed);
      const ops = randomOps(random, 30);
      const other = await openNodeLocalDb();
      const store = await JourneyRepository.open(other, { nodeId: NODE });
      let rest = random.shuffle(ops);
      const seen: SyncOpLogEntry[] = [];
      while (rest.length > 0) {
        const size = 1 + random.below(8);
        const page = rest.slice(0, size);
        rest = rest.slice(size);
        const repeated = random.shuffle(seen).slice(0, random.below(3));
        await other.transaction((connection) => mergePulledOps(connection, [...repeated, ...page]));
        seen.push(...page);
        expect(JSON.parse(await store.exportJSON()), `seed ${seed}`).toEqual(expected(seen));
      }
      await other.close();
    }
  });

  it('keeps the state before an operation it cannot show, until an update can', async () => {
    const [a, b] = [rideId('a'), rideId('b')];
    const newer = (id: typeof a, tick: number) =>
      syncOp(tick, 'ride', id, { ...rideFacts(id, { notes: 'new' }), segments: [] });
    const odd = [newer(a, 2), newer(b, 3)] as const;
    const page = [syncOp(1, 'ride', a, rideFacts(a, { notes: 'old' })), ...odd];
    const unreadable = odd.map(({ opId }) => opId);
    expect(await merge(page)).toEqual({ added: 3, unreadable });
    const notes = async () => (await contents()).rides.map((ride) => ride.notes);
    expect([await notes(), (await contents()).opLog.length]).toEqual([['old'], 3]);

    // Later pages do not make it forget, except where they settle the matter.
    const later = syncOp(4, 'ride', a, rideFacts(a, { notes: 'newest' }));
    expect(await merge([later])).toEqual({ added: 1, unreadable: unreadable.slice(1) });
    const retry = () => driver.transaction(retryUnreadableOps);
    expect(await retry()).toEqual(unreadable.slice(1));
    // Stands in for the update: the same operation is readable now.
    await driver.execute('UPDATE sync_oplog SET payload_json = ? WHERE op_id = ?', [
      JSON.stringify(rideFacts(b, { notes: 'shown' })),
      odd[1].opId,
    ]);
    expect(await retry()).toEqual([]);
    expect(await notes()).toEqual(['newest', 'shown']);
  });

  it('leaves a local ride alone when only unreadable operations arrive for it', async () => {
    const { ride, segments, visits } = rideFacts(rideId('a'));
    await repository.recordRide({ ride, segments, visits });
    await driver.execute('DELETE FROM sync_oplog');
    await merge([
      syncOp(2, 'ride', ride.id, { ...rideFacts(ride.id), segments: [] }, { syncedAt: SYNCED }),
    ]);
    expect((await contents()).rides).toEqual([ride]);
  });

  it('takes the server time of its own operations and adds nothing', async () => {
    const { ride, segments, visits } = rideFacts(rideId('a'));
    const own = await repository.recordRide({ ride, segments, visits });
    expect(await merge([{ ...own, syncedAt: SYNCED }])).toEqual({ added: 0, unreadable: [] });
    expect((await contents()).opLog).toEqual([{ ...own, syncedAt: SYNCED }]);
  });

  it('keeps both operations when another installation used the same ID', async () => {
    const { ride, segments, visits } = rideFacts(rideId('a'), { notes: 'mine' });
    const own = await repository.recordRide({ ride, segments, visits });
    const b = rideId('b');
    const theirs: SyncOpLogEntry = {
      ...own,
      entityId: b,
      payloadJson: JSON.stringify(rideFacts(b)),
      syncedAt: SYNCED,
    };
    await merge([theirs]);
    const { rides, opLog } = await contents();
    expect(rides.map(({ id }) => id)).toEqual([ride.id, b]);
    expect(opLog).toEqual([
      { ...own, opId: own.opId.replace(NODE, 'renamed'), hlc: own.hlc.replace(NODE, 'renamed') },
      theirs,
    ]);
    expect(await ensureInstallationId(driver)).toBe('renamed');
  });

  it('leaves a backup restorable that holds a connection ticket of a newer version', async () => {
    const t = ticketId('t');
    const event = syncOp(1, 'ticket', t, {
      action: 'collect',
      ticket: ticket(t, null),
      connectionCoverage: { version: 99 },
    });
    // Without `syncedAt`, as after leaving the account it came from.
    expect((await merge([event])).unreadable).toEqual([event.opId]);
    await repository.importJSON(await repository.exportJSON());
    expect((await contents()).opLog).toEqual([event]);
  });

  it('stores a page and its cursor together or not at all', async () => {
    const a = rideId('a');
    await driver.transaction((connection) => bindSyncAccount(connection, 'account'));
    const page = [
      syncOp(1, 'ride', a, rideFacts(a, {}, { municipality: '大阪市' }), { syncedAt: SYNCED }),
      syncOp(2, 'ticket', ticketId('t'), ticket(ticketId('t'), a), { syncedAt: SYNCED }),
    ];
    const before = await contents();
    const store = () =>
      driver.transaction(async (connection) => {
        await mergePulledOps(connection, page);
        await saveSyncCursor(connection, asSyncCursor('c1_next'));
      });
    for (const trigger of [
      'BEFORE INSERT ON commemorative_tickets',
      `BEFORE INSERT ON sync_state WHEN NEW.key = 'cursor'`,
    ]) {
      await driver.execute(
        `CREATE TEMP TRIGGER fail ${trigger} BEGIN SELECT RAISE(ABORT, 'interrupted'); END`,
      );
      await expect(store()).rejects.toMatchObject({
        cause: { message: expect.stringContaining('interrupted') },
      });
      await driver.execute('DROP TRIGGER fail');
      expect(await contents()).toEqual(before);
      expect((await readSyncBinding(driver))?.cursor).toBeNull();
    }
    await store();
    expect(await contents()).toEqual(expected(page));
    expect((await readSyncBinding(driver))?.cursor).toBe('c1_next');
  });
});

describe('municipalities after local changes', () => {
  it('take their names from the ride they point to', async () => {
    const place = (slug: string, travelDate: string, name: string) =>
      rideFacts(rideId(slug), { travelDate }, { municipality: name });
    const log = [
      syncOp(1, 'ride', rideId('a'), place('a', '2026-05-02', 'recorded first')),
      syncOp(2, 'ride', rideId('b'), place('b', '2026-05-01', 'earlier trip')),
    ];
    await merge(log);
    await driver.execute(`UPDATE municipality_visits SET names = json_set(names, '$.ja', 'old')`);
    await driver.transaction((connection) => refreshSyncedMunicipalities(connection, null));
    expect((await contents()).municipalityVisits).toEqual(expected(log).municipalityVisits);
  });
});

describe('reconciling tables and log', () => {
  const reconcile = () =>
    driver.transaction((connection) => reconcileLogWithTables(connection, NODE, NOW));

  it('gives rows without history an operation dated by their last change', async () => {
    const updatedAt = '2026-05-20T00:00:00.000Z';
    const facts = rideFacts(rideId('a'), { updatedAt }, { municipality: '大阪市' });
    const t = ticketId('t');
    await merge([
      syncOp(1, 'ride', rideId('a'), facts),
      syncOp(2, 'ticket', t, ticket(t, rideId('a'))),
      syncOp(3, 'ticket', ticketId('u'), ticket(ticketId('u'), null)),
    ]);
    const before = await contents();
    await createJourneyDb(driver).delete(syncOpLog);
    expect(await reconcile()).toBe(3);
    const after = await contents();
    expect({ ...after, opLog: [] }).toEqual({ ...before, opLog: [] });
    expect(after).toEqual(expected(after.opLog));
    expect(after.opLog.map(({ hlc }) => hlc).sort()).toEqual([
      `0-0-${NODE}`,
      `0-1-${NODE}`,
      `${Date.parse(updatedAt)}-0-${NODE}`,
    ]);
    expect(await reconcile()).toBe(0);
  });

  it('keeps a row that the log never held, and lets a logged deletion happen', async () => {
    const [a, b] = [rideId('a'), rideId('b')];
    await merge([syncOp(1, 'ride', a, rideFacts(a)), syncOp(2, 'ride', b, rideFacts(b))]);
    await driver.execute('UPDATE ride_records SET notes = ? WHERE id = ?', ['restored', a]);
    await createJourneyDb(driver)
      .insert(syncOpLog)
      .values([syncOp(3, 'ride', b, null)]);
    expect(await reconcile()).toBe(1);
    const after = await contents();
    expect(after.rides.map(({ id, notes }) => [id, notes])).toEqual([[a, 'restored']]);
    expect(after).toEqual(expected(after.opLog));
  });

  it('catches up instead where the log merely went on', async () => {
    const [a, b, t] = [rideId('a'), rideId('b'), ticketId('t')];
    await merge([
      syncOp(1, 'ride', a, rideFacts(a, { notes: 'old' }, { municipality: 'old' })),
      syncOp(2, 'ride', b, rideFacts(b)),
      syncOp(3, 'ticket', t, ticket(t, b)),
    ]);
    await driver.execute('UPDATE commemorative_tickets SET ride_id = NULL');
    await createJourneyDb(driver)
      .insert(syncOpLog)
      .values([
        syncOp(4, 'ride', a, rideFacts(a, { notes: 'new' }, { municipality: 'new' })),
        syncOp(5, 'ride', rideId('c'), null),
      ]);
    expect(await reconcile()).toBe(0);
    const after = await contents();
    expect(after.rides.map(({ notes }) => notes)).toEqual(['new', null]);
    expect(after.tickets.map((row) => row.rideId)).toEqual([b]);
    expect(after).toEqual(expected(after.opLog));
  });

  it('shows entities that only the log knows', async () => {
    const [a, t] = [rideId('a'), ticketId('t')];
    const log = [
      syncOp(1, 'ride', a, rideFacts(a, {}, { municipality: '大阪市' })),
      syncOp(2, 'ticket', t, ticket(t, a)),
    ];
    await createJourneyDb(driver).insert(syncOpLog).values(log);
    expect(await reconcile()).toBe(0);
    expect(await contents()).toEqual(expected(log));
  });
});
