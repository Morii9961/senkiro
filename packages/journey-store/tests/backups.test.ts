import {
  COMMEMORATIVE_WATERMARK,
  COUNTABLE_VISIT_SQL_PREDICATE,
  type CommemorativeTicket,
  type JourneyBackupFormat,
  type JourneyBackupPayload,
  type JourneyResult,
} from '@senkiro/contracts';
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
const faceTicket: CommemorativeTicket = {
  ...ticketFor(legacyRide.ride.id),
  id: 'sk:ticket:testville:reserved-orphan-part',
  fareProductKind: 'jr-ltd-exp-reserved',
  face: {
    kind: 'jr-ltd-exp-reserved',
    issuerLabel: { value: 'JR西日本', status: 'ride-confirmed', sourceRef: 'sk:operator:jp:jrw' },
    trainName: { value: 'はるか 11号', status: 'ride-confirmed', sourceRef: legacyRide.ride.id },
    departureTime: { value: '09:15', status: 'ride-confirmed', sourceRef: 'traveller-input' },
    arrivalTime: { value: '09:50', status: 'ride-confirmed', sourceRef: 'traveller-input' },
    car: { value: '4', status: 'ride-confirmed', sourceRef: 'traveller-input' },
    seat: { value: '7A', status: 'ride-confirmed', sourceRef: 'traveller-input' },
    amountYen: { value: 1730, status: 'quote-verified', sourceRef: 'quote-1' },
  },
  // Part 2 of 2 saved without Part 1: must preserve as independent ticket without fabricating part 1.
  partSet: { setId: 'set-orphan-1', part: 2, partCount: 2 },
};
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
  value(await original.saveTicket(faceTicket));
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
    expect(value(await restored.inspectBackup(backup))).toEqual({ format, schemaVersion: 2 });
    expect(await jsonOf(restored)).toEqual(before);
    expect(await restored.restoreBackup({ backup, confirmReplace: false })).toMatchObject({
      ok: false,
      code: 'REPLACE_CONFIRMATION_REQUIRED',
    });
    expect(await jsonOf(restored)).toEqual(before);

    expect(value(await restored.restoreBackup({ backup, confirmReplace: true }))).toEqual({
      format,
      schemaVersion: 2,
    });
    expect(value(await restored.restoreBackup({ backup, confirmReplace: true }))).toEqual({
      format,
      schemaVersion: 2,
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
    expect(snapshot.tickets).toEqual([ticket, faceTicket]);
    expect(snapshot.opLog).toHaveLength(6);
    expect(value(await restored.readJourney(query))).toEqual(
      value(await original.readJourney(query)),
    );
    expect(value(await restored.readTicketCandidate(legacyRide.ride.id))).toEqual(
      value(await original.readTicketCandidate(legacyRide.ride.id)),
    );
    expect(value(await restored.listTickets())).toEqual([ticket, faceTicket]);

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
    expect(undone.opLog.at(-1)?.hlc).toBe(`${now()}-6-target`);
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
            ? JSON.stringify({ ...data, schemaVersion: 3 })
            : good.text.replace('senkiro-journey,2', 'senkiro-journey,3'),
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
    expect(value(await restored.inspectBackup(backup))).toEqual({ format, schemaVersion: 2 });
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
    schemaVersion: 2,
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

it('imports v1 JSON, CSV, and SQLite backups into v2 with null face fields', async () => {
  const v1TicketRecord = {
    id: ticket.id,
    externalIds: ticket.externalIds,
    names: ticket.names,
    provenance: ticket.provenance,
    validFrom: ticket.validFrom,
    validTo: ticket.validTo,
    rideId: null,
    templateId: ticket.templateId,
    displayOrigin: ticket.displayOrigin,
    displayDestination: ticket.displayDestination,
    travelDate: ticket.travelDate,
    seatClassLabel: ticket.seatClassLabel,
    nonValidWatermark: ticket.nonValidWatermark,
    allowsBarcode: ticket.allowsBarcode,
  };
  const v1JsonText = JSON.stringify({
    schemaVersion: 1,
    rides: [],
    rideSegments: [],
    visitedStations: [],
    municipalityVisits: [],
    tickets: [v1TicketRecord],
    opLog: [],
  });
  const v1TicketCols = [
    'id',
    'externalIds',
    'names',
    'provenance',
    'validFrom',
    'validTo',
    'rideId',
    'templateId',
    'displayOrigin',
    'displayDestination',
    'travelDate',
    'seatClassLabel',
    'nonValidWatermark',
    'allowsBarcode',
  ] as const;
  const escapeCsv = (cell: string) =>
    /[",\r\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell;
  const v1CsvText = `${[
    ['senkiro-journey', '1'],
    [
      'table',
      'rides',
      'id',
      'externalIds',
      'names',
      'provenance',
      'validFrom',
      'validTo',
      'travelDate',
      'originStationId',
      'destinationStationId',
      'segmentIds',
      'lineId',
      'vehicleSeriesId',
      'trainNumber',
      'farePaidYen',
      'notes',
      'createdAt',
      'updatedAt',
    ],
    ['table', 'rideSegments', 'rideId', 'segmentId', 'direction', 'operatingKm'],
    ['table', 'visitedStations', 'rideId', 'stationId', 'visitKind', 'municipalityCode'],
    [
      'table',
      'municipalityVisits',
      'municipalityCode',
      'names',
      'prefectureCode',
      'firstVisitedAt',
      'triggeredByRideId',
    ],
    ['table', 'tickets', ...v1TicketCols],
    ['row', 'tickets', ...v1TicketCols.map((col) => JSON.stringify(v1TicketRecord[col]))],
    [
      'table',
      'opLog',
      'opId',
      'hlc',
      'entityType',
      'entityId',
      'op',
      'payloadJson',
      'syncedAt',
      'createdAt',
    ],
  ]
    .map((row) => row.map(escapeCsv).join(','))
    .join('\r\n')}\r\n`;

  const v1Db = await openNodeLocalDb();
  let v1SqliteBytes: Uint8Array;
  const v1Ddl = [
    `CREATE TABLE ride_records (
      id TEXT NOT NULL PRIMARY KEY,
      external_ids TEXT NOT NULL CHECK (json_valid(external_ids)),
      names TEXT NOT NULL CHECK (json_valid(names)),
      provenance TEXT NOT NULL CHECK (json_valid(provenance)),
      valid_from TEXT,
      valid_to TEXT,
      travel_date TEXT NOT NULL,
      origin_station_id TEXT NOT NULL,
      destination_station_id TEXT NOT NULL,
      segment_ids TEXT NOT NULL CHECK (json_valid(segment_ids)),
      line_id TEXT,
      vehicle_series_id TEXT,
      train_number TEXT,
      fare_paid_yen INTEGER,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) STRICT`,
    `CREATE TABLE ride_segments (
      ride_id TEXT NOT NULL REFERENCES ride_records(id) ON DELETE CASCADE,
      segment_id TEXT NOT NULL,
      direction TEXT NOT NULL CONSTRAINT ride_direction CHECK (direction IN ('forward','reverse','unknown')),
      operating_km REAL,
      PRIMARY KEY (ride_id, segment_id, direction)
    ) STRICT`,
    `CREATE TABLE visited_stations (
      ride_id TEXT NOT NULL REFERENCES ride_records(id) ON DELETE CASCADE,
      station_id TEXT NOT NULL,
      visit_kind TEXT NOT NULL CONSTRAINT visit_kind_allowed CHECK (visit_kind IN ('boarded','alighted','transferred','passed_through')),
      municipality_code TEXT,
      CONSTRAINT municipality_countable_visit CHECK (municipality_code IS NULL OR (${COUNTABLE_VISIT_SQL_PREDICATE})),
      PRIMARY KEY (ride_id, station_id, visit_kind)
    ) STRICT`,
    `CREATE TABLE municipality_visits (
      municipality_code TEXT NOT NULL PRIMARY KEY,
      names TEXT NOT NULL CHECK (json_valid(names)),
      prefecture_code TEXT NOT NULL,
      first_visited_at TEXT NOT NULL,
      triggered_by_ride_id TEXT NOT NULL REFERENCES ride_records(id)
    ) STRICT`,
    `CREATE TABLE commemorative_tickets (
      id TEXT NOT NULL PRIMARY KEY,
      external_ids TEXT NOT NULL CHECK (json_valid(external_ids)),
      names TEXT NOT NULL CHECK (json_valid(names)),
      provenance TEXT NOT NULL CHECK (json_valid(provenance)),
      valid_from TEXT,
      valid_to TEXT,
      ride_id TEXT REFERENCES ride_records(id) ON DELETE SET NULL,
      template_id TEXT NOT NULL CONSTRAINT ticket_template CHECK (template_id IN ('jnr-seiji','showa-b-ticket','kansai-maroon')),
      display_origin TEXT NOT NULL CHECK (json_valid(display_origin)),
      display_destination TEXT NOT NULL CHECK (json_valid(display_destination)),
      travel_date TEXT NOT NULL,
      seat_class_label TEXT,
      non_valid_watermark TEXT NOT NULL CONSTRAINT ticket_watermark CHECK (non_valid_watermark = '${COMMEMORATIVE_WATERMARK}'),
      allows_barcode INTEGER NOT NULL CONSTRAINT ticket_no_barcode CHECK (allows_barcode = 0)
    ) STRICT`,
    `CREATE TABLE sync_oplog (
      op_id TEXT NOT NULL PRIMARY KEY,
      hlc TEXT NOT NULL,
      entity_type TEXT NOT NULL CONSTRAINT sync_entity_type CHECK (entity_type IN ('ride','ride_segment','visited_station','municipality_visit','ticket')),
      entity_id TEXT NOT NULL,
      op TEXT NOT NULL CONSTRAINT sync_op_allowed CHECK (op IN ('upsert','delete')),
      payload_json TEXT CHECK (payload_json IS NULL OR json_valid(payload_json)),
      synced_at TEXT,
      created_at TEXT NOT NULL
    ) STRICT`,
  ];
  try {
    for (const ddl of v1Ddl) {
      await v1Db.execute(ddl);
    }
    await v1Db.execute(
      `INSERT INTO commemorative_tickets (
        id, external_ids, names, provenance, valid_from, valid_to, ride_id,
        template_id, display_origin, display_destination, travel_date,
        seat_class_label, non_valid_watermark, allows_barcode
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        v1TicketRecord.id,
        JSON.stringify(v1TicketRecord.externalIds),
        JSON.stringify(v1TicketRecord.names),
        JSON.stringify(v1TicketRecord.provenance),
        v1TicketRecord.validFrom,
        v1TicketRecord.validTo,
        v1TicketRecord.rideId,
        v1TicketRecord.templateId,
        JSON.stringify(v1TicketRecord.displayOrigin),
        JSON.stringify(v1TicketRecord.displayDestination),
        v1TicketRecord.travelDate,
        v1TicketRecord.seatClassLabel,
        v1TicketRecord.nonValidWatermark,
        0,
      ],
    );
    await v1Db.execute('PRAGMA user_version = 1');
    v1SqliteBytes = await v1Db.exportSQLite();
  } finally {
    await v1Db.close();
  }

  const samples: readonly JourneyBackupPayload[] = [
    { format: 'json', text: v1JsonText },
    { format: 'csv', text: v1CsvText },
    { format: 'sqlite', bytes: v1SqliteBytes },
  ];
  for (const backup of samples) {
    const fresh = await openNodeLocalDb();
    try {
      const store = await openJourneyStore(fresh, {
        ...options,
        nodeId: `v1_${backup.format}`,
        catalogs,
      });
      expect(value(await store.inspectBackup(backup))).toEqual({
        format: backup.format,
        schemaVersion: 1,
      });
      expect(value(await store.restoreBackup({ backup, confirmReplace: true }))).toEqual({
        format: backup.format,
        schemaVersion: 2,
      });
      expect(value(await store.listTickets())).toEqual([
        { ...ticket, rideId: null, fareProductKind: null, face: null, partSet: null },
      ]);
      expect(await fresh.execute('PRAGMA user_version')).toEqual([[2]]);
    } finally {
      await fresh.close();
    }
  }
});

it('drops invalid faces while keeping tickets and rejects unknown fareProductKind atomically across all 3 formats', async () => {
  const data = await jsonOf(original);
  const before = await jsonOf(restored);

  const badFaceData: JourneyBackup = {
    ...data,
    tickets: data.tickets.map((row) =>
      row.id === faceTicket.id && row.face !== null
        ? {
            ...row,
            face: {
              ...row.face,
              departureTime: { value: '25:99', status: 'ride-confirmed', sourceRef: 'bad' },
            },
          }
        : row,
    ),
  };
  for (const format of ['json', 'csv'] as const) {
    const payload = textPayload(format, badFaceData);
    expect(value(await restored.restoreBackup({ backup: payload, confirmReplace: true }))).toEqual({
      format,
      schemaVersion: 2,
    });
    const list = value(await restored.listTickets());
    expect(list.find((row) => row.id === faceTicket.id)).toEqual({
      ...faceTicket,
      face: null,
    });
  }

  // SQLite bad face drops face, keeps ticket.
  const scratchDb = await openNodeLocalDb();
  try {
    await JourneyRepository.open(scratchDb, { nodeId: 'scratch' });
    await scratchDb.importSQLite(await source.exportSQLite());
    await scratchDb.execute(
      `UPDATE commemorative_tickets SET face = '{"kind":"jr-fare","issuerLabel":{"value":"<script>","status":"ride-confirmed","sourceRef":null}}' WHERE id = ?`,
      [faceTicket.id],
    );
    const badFaceSqlite: JourneyBackupPayload = {
      format: 'sqlite',
      bytes: await scratchDb.exportSQLite(),
    };
    expect(
      value(await restored.restoreBackup({ backup: badFaceSqlite, confirmReplace: true })),
    ).toEqual({ format: 'sqlite', schemaVersion: 2 });
    const list = value(await restored.listTickets());
    expect(list.find((row) => row.id === faceTicket.id)).toEqual({
      ...faceTicket,
      face: null,
    });

    // Reset restored back to `before`, then test unknown fareProductKind across JSON, CSV, SQLite.
    await target.importSQLite(
      await (async () => {
        const resetDb = await openNodeLocalDb();
        try {
          const s = await openJourneyStore(resetDb, { ...options, nodeId: 'reset', catalogs });
          value(
            await s.restoreBackup({ backup: textPayload('json', before), confirmReplace: true }),
          );
          return await resetDb.exportSQLite();
        } finally {
          await resetDb.close();
        }
      })(),
    );

    const badKindData = {
      ...data,
      tickets: data.tickets.map((row) =>
        row.id === faceTicket.id ? { ...row, fareProductKind: 'mystery-pass' } : row,
      ),
    } as unknown as JourneyBackup;

    await scratchDb.importSQLite(await source.exportSQLite());
    await scratchDb.execute('PRAGMA ignore_check_constraints = ON');
    await scratchDb.execute(
      "UPDATE commemorative_tickets SET fare_product_kind = 'mystery-pass' WHERE id = ?",
      [faceTicket.id],
    );
    const badKindPayloads: readonly JourneyBackupPayload[] = [
      textPayload('json', badKindData),
      textPayload('csv', badKindData),
      { format: 'sqlite', bytes: await scratchDb.exportSQLite() },
    ];
    for (const payload of badKindPayloads) {
      const inspected = await restored.inspectBackup(payload);
      expect(inspected).toMatchObject({ ok: false, code: 'INVALID_BACKUP' });
      if (!inspected.ok) {
        expect(inspected.message).toContain(faceTicket.id);
      }
      const rejected = await restored.restoreBackup({ backup: payload, confirmReplace: true });
      expect(rejected).toMatchObject({ ok: false, code: 'INVALID_BACKUP' });
      if (!rejected.ok) {
        expect(rejected.message).toContain(faceTicket.id);
      }
      expect(await jsonOf(restored)).toEqual(before);
    }
  } finally {
    await scratchDb.close();
  }
});

it('v1.2 · round-trips a styled face through all 3 formats, keeps unstyled v2 faces and drops unknown styleId', async () => {
  const styledTicket: CommemorativeTicket = {
    ...ticketFor(legacyRide.ride.id),
    id: 'sk:ticket:testville:styled-hankyu',
    fareProductKind: 'private-fare',
    face: {
      kind: 'private-fare',
      issuerLabel: {
        value: '阪急電鉄',
        status: 'ride-confirmed',
        sourceRef: 'sk:operator:jp:hankyu',
      },
      trainName: { value: null, status: 'missing', sourceRef: null },
      departureTime: { value: null, status: 'missing', sourceRef: null },
      arrivalTime: { value: null, status: 'missing', sourceRef: null },
      car: { value: null, status: 'missing', sourceRef: null },
      seat: { value: null, status: 'missing', sourceRef: null },
      amountYen: { value: 170, status: 'ride-confirmed', sourceRef: legacyRide.ride.id },
      styleId: 'hankyu',
    },
    partSet: null,
  };
  value(await original.saveTicket(styledTicket));
  for (const format of formats) {
    const backup = value(await original.exportBackup(format));
    expect(value(await restored.restoreBackup({ backup, confirmReplace: true }))).toEqual({
      format,
      schemaVersion: 2,
    });
    const list = value(await restored.listTickets());
    expect(list.find((row) => row.id === styledTicket.id)).toEqual(styledTicket);
    // A v2 face written before v1.2 has no styleId and still imports unchanged.
    const unstyled = list.find((row) => row.id === faceTicket.id);
    expect(unstyled).toEqual(faceTicket);
    expect(
      unstyled?.face !== null && unstyled?.face !== undefined && 'styleId' in unstyled.face,
    ).toBe(false);
  }

  const data = await jsonOf(original);
  const badStyle: JourneyBackup = {
    ...data,
    tickets: data.tickets.map((row) =>
      row.id === styledTicket.id && row.face !== null
        ? ({ ...row, face: { ...row.face, styleId: 'jr-logo-replica' } } as unknown as typeof row)
        : row,
    ),
  };
  for (const format of ['json', 'csv'] as const) {
    expect(
      value(
        await restored.restoreBackup({
          backup: textPayload(format, badStyle),
          confirmReplace: true,
        }),
      ),
    ).toEqual({ format, schemaVersion: 2 });
    const list = value(await restored.listTickets());
    expect(list.find((row) => row.id === styledTicket.id)).toEqual({ ...styledTicket, face: null });
  }
});
