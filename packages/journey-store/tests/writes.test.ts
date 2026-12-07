import type { JourneyRideInput } from '@senkiro/contracts';
import { JourneyRepository } from '@senkiro/local-db';
import { openNodeLocalDb } from '@senkiro/local-db/node';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { openJourneyStore } from '../src/index.ts';
import { date, now, rideInput, ticketFor } from './fixtures.ts';

const options = { nodeId: 'fixture_node', now };
let driver: Awaited<ReturnType<typeof openNodeLocalDb>>;
let store: Awaited<ReturnType<typeof openJourneyStore>>;
let legacy: JourneyRepository;
const sqliteWarnings: unknown[][] = [];

beforeAll(() => {
  vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
    sqliteWarnings.push(args);
  });
});

afterAll(() => vi.restoreAllMocks());

beforeEach(async () => {
  driver = await openNodeLocalDb();
  store = await openJourneyStore(driver, options);
  legacy = await JourneyRepository.open(driver, options);
});

afterEach(async () => {
  await driver.close();
  expect(sqliteWarnings.splice(0)).toEqual([]);
});

function confirm(confirmationKey: string, first: JourneyRideInput, ...rest: JourneyRideInput[]) {
  return store.confirmRides({
    confirmationKey,
    travelDate: first.ride.travelDate,
    legs: [first, ...rest],
  });
}

it('serializes concurrent confirms and replays the original receipt after editing and deleting', async () => {
  const first = rideInput('first');
  const second = rideInput('second', 'other');
  const [a, b, conflict] = await Promise.all([
    confirm('key', first, second),
    confirm('key', first, second),
    confirm('different-key', first),
  ]);
  expect(a).toEqual({ ok: true, value: { rideIds: [first.ride.id, second.ride.id] } });
  expect(b).toEqual(a);
  expect(conflict).toMatchObject({ ok: false, code: 'CONFLICT' });
  expect(await confirm('key', second, first)).toMatchObject({ ok: false, code: 'CONFLICT' });
  expect(await legacy.readSyncOpLog()).toHaveLength(2);
  expect(
    await store.editRide({ ...first, ride: { ...first.ride, notes: 'edited', createdAt: '' } }),
  ).toMatchObject({ ok: true });
  expect(await legacy.getRide(first.ride.id)).toMatchObject({
    notes: 'edited',
    createdAt: first.ride.createdAt,
  });
  expect(await store.deleteRide(first.ride.id)).toMatchObject({ ok: true });
  expect(await confirm('key', first, second)).toEqual(a);
  expect(await legacy.getRide(first.ride.id)).toBeUndefined();
  expect(await legacy.readSyncOpLog()).toHaveLength(4);
});

it('saves each leg on its own date and replays a mixed-date batch after a lost receipt', async () => {
  const first = rideInput('outbound', 'main', '11111', '2026-12-04');
  const second = rideInput('return', 'other', '22222', '2026-12-05');
  // The first result never reaches the caller, but SQLite already committed it.
  await confirm('mixed', first, second);
  const backup = await legacy.exportJSON();
  expect(await confirm('mixed', first, second)).toEqual({
    ok: true,
    value: { rideIds: [first.ride.id, second.ride.id] },
  });
  expect(await legacy.getRide(first.ride.id)).toEqual(first.ride);
  expect(await legacy.getRide(second.ride.id)).toEqual(second.ride);
  expect(
    await driver.execute(
      'SELECT municipality_code, first_visited_at, triggered_by_ride_id FROM municipality_visits ORDER BY municipality_code',
    ),
  ).toEqual([
    ['11111', '2026-12-04', first.ride.id],
    ['22222', '2026-12-05', second.ride.id],
  ]);
  expect(
    await confirm('mixed', first, { ...second, ride: { ...second.ride, travelDate: date } }),
  ).toMatchObject({ ok: false, code: 'CONFLICT' });
  expect(await legacy.readSyncOpLog()).toHaveLength(2);
  expect(await legacy.exportJSON()).toBe(backup);
});

it('rolls back a mixed-date batch when its second ride ID already exists', async () => {
  const first = rideInput('outbound', 'main', '11111', '2026-12-04');
  const second = rideInput('return', 'other', '22222', '2026-12-05');
  expect(await confirm('prior', second)).toMatchObject({ ok: true });
  const before = await legacy.exportJSON();

  expect(await confirm('mixed-conflict', first, second)).toMatchObject({
    ok: false,
    code: 'CONFLICT',
  });
  expect(await legacy.getRide(first.ride.id)).toBeUndefined();
  expect(await legacy.exportJSON()).toBe(before);
});

it('rolls back the first leg, all child rows, and its HLC after SQLite aborts the second leg', async () => {
  const first = rideInput('good');
  const second = rideInput('fail');
  await driver.execute(
    "CREATE TEMP TRIGGER fail_leg BEFORE INSERT ON ride_records WHEN new.id = 'sk:ride:testville:fail' BEGIN SELECT RAISE(ABORT, 'forced mid-batch error'); END",
  );
  expect(await confirm('rollback', first, second)).toMatchObject({
    ok: false,
    code: 'STORAGE_FAILURE',
  });
  expect(sqliteWarnings.shift()).toEqual(expect.arrayContaining(['SQLITE_CONSTRAINT_TRIGGER']));
  expect(JSON.parse(await legacy.exportJSON())).toEqual({
    schemaVersion: 2,
    rides: [],
    rideSegments: [],
    visitedStations: [],
    municipalityVisits: [],
    tickets: [],
    opLog: [],
  });
  await driver.execute('DROP TRIGGER fail_leg');
  expect(await confirm('rollback', first, second)).toMatchObject({ ok: true });
});

it('reads a v1 ride and undoes edits, then re-elects same-area evidence as the earliest ride is removed', async () => {
  const probe = rideInput('probe', 'probe', '11111', '2026-11-12', 'synthetic');
  const first = rideInput('first', 'main', '11111', '2026-11-13');
  const second = rideInput('second', 'second', '11111', '2026-11-14');
  const third = rideInput('third', 'third');
  await legacy.recordRide(probe);
  await legacy.recordRide(first);
  await legacy.saveCommemorativeTicket(ticketFor(first.ride.id));
  expect(await confirm('second', second)).toMatchObject({ ok: true });
  expect(await confirm('third', third)).toMatchObject({ ok: true });

  const area = () =>
    driver.execute(
      "SELECT first_visited_at, triggered_by_ride_id FROM municipality_visits WHERE municipality_code = '11111'",
    );
  expect(await area()).toEqual([[first.ride.travelDate, first.ride.id]]);
  const edited = rideInput('first', 'elsewhere', '22222');
  expect(await store.editRide(edited)).toMatchObject({ ok: true });
  expect(await area()).toEqual([[second.ride.travelDate, second.ride.id]]);
  expect(await store.undoRide(first.ride.id)).toMatchObject({ ok: true });
  expect(await legacy.getRide(first.ride.id)).toEqual(first.ride);
  expect(await area()).toEqual([[first.ride.travelDate, first.ride.id]]);
  expect(await store.deleteRide(first.ride.id)).toMatchObject({ ok: true });
  expect(await area()).toEqual([[second.ride.travelDate, second.ride.id]]);
  expect(await driver.execute('SELECT ride_id FROM commemorative_tickets')).toEqual([[null]]);
  expect(await store.undoRide(second.ride.id)).toMatchObject({ ok: true });
  expect(await area()).toEqual([[date, third.ride.id]]);
  expect(await store.undoRide(second.ride.id)).toMatchObject({ ok: false, code: 'NOT_FOUND' });
});

it('reports invalid confirmations without writing', async () => {
  const first = rideInput('first');
  const second = rideInput('second', 'other', '22222', '2026-12-05');
  expect(
    await store.confirmRides({
      confirmationKey: 'wrong-batch-date',
      travelDate: second.ride.travelDate,
      legs: [first, second],
    }),
  ).toMatchObject({ ok: false, code: 'INVALID_INPUT' });
  const invalidDate = rideInput('invalid-date', 'other', '22222', '2026-02-30');
  expect(await confirm('key', first, invalidDate)).toMatchObject({
    ok: false,
    code: 'INVALID_INPUT',
  });
  expect(await confirm('key', first, first)).toMatchObject({ ok: false, code: 'INVALID_INPUT' });
  expect(await confirm('key', { ...first, segments: [] })).toMatchObject({
    ok: false,
    code: 'INVALID_INPUT',
  });
  expect(await legacy.readSyncOpLog()).toEqual([]);
});
