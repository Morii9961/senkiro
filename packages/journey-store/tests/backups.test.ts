import type { JourneyBackupFormat, JourneyBackupPayload, JourneyResult } from '@senkiro/contracts';
import { type JourneyBackup, JourneyRepository } from '@senkiro/local-db';
import { openNodeLocalDb } from '@senkiro/local-db/node';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { encodeJourneyCsv } from '../src/csv.ts';
import { openJourneyStore } from '../src/index.ts';
import { catalogFor, query } from './catalog-fixture.ts';
import { date, now, rideInput, ticketFor } from './fixtures.ts';

const options = { nodeId: 'source', now };
const legacyRide = rideInput('legacy', 'main');
const latest = rideInput('current', 'alternate', '22222');
latest.ride.farePaidYen = null;
latest.ride.trainNumber = '';
latest.ride.notes = null;
const current = {
  ...latest,
  segments: latest.segments.map((segment) => ({ ...segment, operatingKm: null })),
};
const probe = rideInput('normal-probe', 'probe', '33333', date, 'synthetic');
const ticket = ticketFor(legacyRide.ride.id);
const catalogs = [catalogFor(legacyRide, current, probe)];
type Driver = Awaited<ReturnType<typeof openNodeLocalDb>>;
let source: Driver;
let target: Driver;
let original: Awaited<ReturnType<typeof openJourneyStore>>;
let restored: Awaited<ReturnType<typeof openJourneyStore>>;
const warnings: unknown[][] = [];

function value<T>(result: JourneyResult<T>): T {
  if (!result.ok) {
    throw new Error(`${result.code}: ${result.message}`);
  }
  return result.value;
}

function shape(document: JourneyBackupPayload): JourneyBackup {
  if (document.format !== 'json') {
    throw new Error('Expected a JSON backup.');
  }
  return JSON.parse(document.text) as JourneyBackup;
}

function textPayload(format: 'json' | 'csv', data: JourneyBackup): JourneyBackupPayload {
  return { format, text: format === 'json' ? JSON.stringify(data) : encodeJourneyCsv(data) };
}

async function jsonOf(store: typeof original) {
  return shape(value(await store.exportBackup('json')));
}

beforeAll(() => {
  vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => warnings.push(args));
});

afterAll(() => vi.restoreAllMocks());

beforeEach(async () => {
  source = await openNodeLocalDb();
  target = await openNodeLocalDb();
  original = await openJourneyStore(source, { ...options, catalogs });
  restored = await openJourneyStore(target, { ...options, nodeId: 'target', catalogs });
  const legacy = await JourneyRepository.open(source, options);
  await legacy.recordRide(legacyRide);
  await legacy.recordRide(probe);
  value(await original.confirmRides({ confirmationKey: 'new', travelDate: date, legs: [current] }));
  value(await original.editRide({ ...current, ride: { ...current.ride, notes: '' } }));
  value(await original.saveTicket(ticket));
  value(
    await restored.confirmRides({
      confirmationKey: 'keep',
      travelDate: date,
      legs: [rideInput('keep')],
    }),
  );
});

afterEach(async () => {
  await Promise.all([source.close(), target.close()]);
  expect(warnings.splice(0)).toEqual([]);
});

const formats: readonly JourneyBackupFormat[] = ['json', 'csv', 'sqlite'];
it.each(formats)(
  'round-trips six tables and HLC through %s, preserving footprint and ticket face',
  async (format) => {
    const backup = value(await original.exportBackup(format));
    const before = await jsonOf(restored);
    expect(value(await restored.inspectBackup(backup))).toEqual({ format, schemaVersion: 1 });
    expect(await jsonOf(restored)).toEqual(before);
    expect(await restored.restoreBackup({ backup, confirmReplace: false })).toMatchObject({
      ok: false,
      code: 'REPLACE_CONFIRMATION_REQUIRED',
    });
    expect(await jsonOf(restored)).toEqual(before);

    expect(value(await restored.restoreBackup({ backup, confirmReplace: true }))).toEqual({
      format,
      schemaVersion: 1,
    });
    expect(value(await restored.restoreBackup({ backup, confirmReplace: true }))).toEqual({
      format,
      schemaVersion: 1,
    });
    const snapshot = await jsonOf(restored);
    expect(snapshot).toEqual(await jsonOf(original));
    expect(snapshot.rides).toHaveLength(3);
    expect(snapshot.rideSegments.map(({ operatingKm }) => operatingKm)).toEqual([null, 0, 0]);
    expect(
      snapshot.rides.map(({ farePaidYen, trainNumber }) => [farePaidYen, trainNumber]),
    ).toEqual([
      [null, ''],
      [0, null],
      [0, null],
    ]);
    expect(snapshot.visitedStations).toHaveLength(9);
    expect(snapshot.municipalityVisits).toHaveLength(3);
    expect(snapshot.tickets).toEqual([ticket]);
    expect(snapshot.opLog).toHaveLength(5);
    expect(value(await restored.readJourney(query))).toEqual(
      value(await original.readJourney(query)),
    );
    expect(value(await restored.readTicketCandidate(legacyRide.ride.id))).toEqual(
      value(await original.readTicketCandidate(legacyRide.ride.id)),
    );
    expect(value(await restored.listTickets())).toEqual([ticket]);

    expect(
      value(
        await restored.confirmRides({ confirmationKey: 'new', travelDate: date, legs: [current] }),
      ),
    ).toEqual({
      rideIds: [current.ride.id],
    });
    expect(await jsonOf(restored)).toEqual(snapshot);
    value(await restored.undoRide(current.ride.id));
    const undone = await jsonOf(restored);
    expect(undone.rides.find(({ id }) => id === current.ride.id)?.notes).toBeNull();
    expect(undone.opLog.at(-1)?.hlc).toBe(`${now()}-5-target`);
  },
);

it.each(['json', 'csv'] as const)(
  'rejects malformed %s tables, duplicate IDs, broken references, banned ticket data and provenance',
  async (format) => {
    const data = await jsonOf(original);
    const before = await jsonOf(restored);
    const badRide = {
      ...legacyRide.ride,
      provenance: { ...legacyRide.ride.provenance, dataNature: 'fabricated' },
    } as unknown as typeof legacyRide.ride;
    const malformed: JourneyBackupPayload[] = [
      { format, text: 'bad file' },
      textPayload(format, { ...data, rides: [...data.rides, legacyRide.ride] }),
      textPayload(format, { ...data, rides: [badRide, current.ride, probe.ride] }),
      textPayload(format, {
        ...data,
        rideSegments: [
          ...data.rideSegments,
          {
            segmentId: 'sk:segment:testville:main',
            rideId: 'sk:ride:testville:absent',
            direction: 'forward',
            operatingKm: 0,
          },
        ],
      }),
      textPayload(format, {
        ...data,
        tickets: [{ ...ticket, nonValidWatermark: 'valid for travel' } as unknown as typeof ticket],
      }),
      textPayload(format, {
        ...data,
        tickets: [{ ...ticket, rideId: 'sk:ride:testville:absent' }],
      }),
      textPayload(format, {
        ...data,
        opLog: data.opLog.map((entry) => ({ ...entry, hlc: 'invalid' })),
      }),
    ];
    const good = value(await original.exportBackup(format));
    if (good.format !== 'sqlite') {
      malformed.push({
        format,
        text:
          format === 'json'
            ? JSON.stringify({ ...data, opLog: undefined })
            : good.text
                .split('\r\n')
                .filter((row) => !/^(table|row),opLog,/.test(row))
                .join('\r\n'),
      });
      const unsupported = {
        format,
        text:
          format === 'json'
            ? JSON.stringify({ ...data, schemaVersion: 2 })
            : good.text.replace('senkiro-journey,1', 'senkiro-journey,2'),
      };
      expect(await restored.inspectBackup(unsupported)).toMatchObject({
        ok: false,
        code: 'UNSUPPORTED_VERSION',
      });
      expect(
        await restored.restoreBackup({ backup: unsupported, confirmReplace: true }),
      ).toMatchObject({ ok: false, code: 'UNSUPPORTED_VERSION' });
    }
    for (const backup of malformed) {
      expect(await restored.inspectBackup(backup)).toMatchObject({
        ok: false,
        code: 'INVALID_BACKUP',
      });
      expect(await restored.restoreBackup({ backup, confirmReplace: true })).toMatchObject({
        ok: false,
        code: 'INVALID_BACKUP',
      });
      expect(await jsonOf(restored)).toEqual(before);
    }
  },
);

it.each(['json', 'csv'] as const)(
  'rolls back old rows when valid %s bytes fail during the final table write',
  async (format) => {
    const before = await jsonOf(restored);
    const backup = value(await original.exportBackup(format));
    await target.execute(
      "CREATE TEMP TRIGGER fail_log BEFORE INSERT ON sync_oplog BEGIN SELECT RAISE(ABORT, 'forced restore failure'); END",
    );
    expect(value(await restored.inspectBackup(backup))).toEqual({ format, schemaVersion: 1 });
    expect(await restored.restoreBackup({ backup, confirmReplace: true })).toMatchObject({
      ok: false,
      code: 'STORAGE_FAILURE',
    });
    expect(warnings.shift()).toEqual(expect.arrayContaining(['SQLITE_CONSTRAINT_TRIGGER']));
    expect(await jsonOf(restored)).toEqual(before);
  },
);

it('rejects malformed SQLite, unsupported version, wrong schema, bad references, provenance and illegal tickets', async () => {
  const before = await jsonOf(restored);
  const good = await source.exportSQLite();

  async function reject(
    bytes: Uint8Array,
    code: 'INVALID_BACKUP' | 'UNSUPPORTED_VERSION' = 'INVALID_BACKUP',
  ) {
    const backup = { format: 'sqlite', bytes } as const;
    expect(await restored.inspectBackup(backup)).toMatchObject({ ok: false, code });
    expect(await restored.restoreBackup({ backup, confirmReplace: true })).toMatchObject({
      ok: false,
      code,
    });
    expect(await jsonOf(restored)).toEqual(before);
  }

  await reject(new Uint8Array([1, 2, 3]));
  await source.execute('PRAGMA user_version = 42');
  await reject(await source.exportSQLite(), 'UNSUPPORTED_VERSION');
  await source.importSQLite(good);
  await source.execute('DROP TABLE sync_oplog');
  await reject(await source.exportSQLite());
  await source.importSQLite(good);
  await source.execute('PRAGMA foreign_keys = OFF');
  await source.execute("UPDATE ride_segments SET ride_id = 'sk:ride:testville:missing'");
  await reject(await source.exportSQLite());
  await source.importSQLite(good);
  await source.execute(
    "UPDATE ride_records SET provenance = json_set(provenance, '$.dataNature', 'bad')",
  );
  await reject(await source.exportSQLite());
  await source.importSQLite(good);
  await source.execute('PRAGMA ignore_check_constraints = ON');
  await source.execute("UPDATE commemorative_tickets SET non_valid_watermark = 'ride now'");
  await reject(await source.exportSQLite());
});

it('preserves the target on a SQLite destination write failure after successful inspection', async () => {
  const before = await jsonOf(restored);
  const backup = value(await original.exportBackup('sqlite'));
  expect(value(await restored.inspectBackup(backup))).toEqual({
    format: 'sqlite',
    schemaVersion: 1,
  });
  await target.execute('BEGIN IMMEDIATE');
  try {
    expect(await restored.restoreBackup({ backup, confirmReplace: true })).toMatchObject({
      ok: false,
      code: 'STORAGE_FAILURE',
    });
  } finally {
    await target.execute('ROLLBACK');
  }
  expect(await jsonOf(restored)).toEqual(before);
});
