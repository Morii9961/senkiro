import {
  COUNTABLE_VISIT_SQL_PREDICATE,
  type CommemorativeTicket,
  FACE_FIELD_STATUSES,
  isCountableVisit,
  isMuseumFareProductKind,
  isTicketFaceStyleId,
  type MunicipalityVisit,
  type MuseumFareProductKind,
  type MuseumTicketFace,
  type RideRecord,
  type RideSegment,
  type SyncOpLogEntry,
} from '@senkiro/contracts';
import { ne, sql } from 'drizzle-orm';
import { JourneyBackupError } from './backup-error.ts';
import { insertRows, type JourneyDb } from './db.ts';
import { INSTALLATION_ID_KEY, MUNICIPALITY_EVIDENCE_SQL, SCHEMA_VERSION } from './ddl.ts';
import { readHlc } from './hlc.ts';
import {
  commemorativeTickets,
  municipalityVisits,
  rideRecords,
  rideSegments,
  syncOpLog,
  syncState,
  visitedStations,
} from './schema.ts';
import { readConnectionCoverages, requireCollectedTickets } from './ticket-connection-coverage.ts';
import { validateRide, validateTicket } from './validation.ts';

export type StoredStationVisit = typeof visitedStations.$inferSelect;
export const countableVisit = sql.raw(COUNTABLE_VISIT_SQL_PREDICATE);

export interface JourneyBackup {
  schemaVersion: typeof SCHEMA_VERSION;
  rides: RideRecord[];
  rideSegments: RideSegment[];
  visitedStations: StoredStationVisit[];
  municipalityVisits: MunicipalityVisit[];
  tickets: CommemorativeTicket[];
  opLog: SyncOpLogEntry[];
}

export const JOURNEY_BACKUP_COLUMNS = {
  rides: [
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
  rideSegments: ['rideId', 'segmentId', 'direction', 'operatingKm'],
  visitedStations: ['rideId', 'stationId', 'visitKind', 'municipalityCode'],
  municipalityVisits: [
    'municipalityCode',
    'names',
    'prefectureCode',
    'firstVisitedAt',
    'triggeredByRideId',
  ],
  tickets: [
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
    'fareProductKind',
    'face',
    'partSet',
    'nonValidWatermark',
    'allowsBarcode',
  ],
  opLog: ['opId', 'hlc', 'entityType', 'entityId', 'op', 'payloadJson', 'syncedAt', 'createdAt'],
} as const satisfies {
  [Table in Exclude<
    keyof JourneyBackup,
    'schemaVersion'
  >]: readonly (keyof JourneyBackup[Table][number])[];
};

const V2_ONLY_TICKET_COLUMNS = new Set<string>(['fareProductKind', 'face', 'partSet']);
const V1_TICKET_COLUMNS = JOURNEY_BACKUP_COLUMNS.tickets.filter(
  (column) => !V2_ONLY_TICKET_COLUMNS.has(column),
);

const FACE_KEYS = new Set([
  'kind',
  'issuerLabel',
  'trainName',
  'departureTime',
  'arrivalTime',
  'car',
  'seat',
  'amountYen',
  'styleId',
]);
const FIELD_KEYS = new Set(['value', 'status', 'sourceRef']);
const FACE_STATUSES = new Set<string>(FACE_FIELD_STATUSES);
const FACE_TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const FACE_CAR_PATTERN = /^\d{1,2}$/;
const FACE_SEAT_PATTERN = /^\d{1,2}[A-E]$/;
const FACE_MARKUP = /[<>]|javascript:|data:|https?:\/\//i;
const FACE_MACHINE_KEY = /qr|bar_?code|magnetic|mag_?stripe|nfc|aztec|data_?matrix|pdf_?417/i;
const RECORDED_FACE_FIELDS: Readonly<Record<MuseumFareProductKind, ReadonlySet<string>>> = {
  'jr-fare': new Set(['issuerLabel', 'amountYen']),
  'jr-ltd-exp-unreserved': new Set(['issuerLabel', 'amountYen']),
  'jr-ltd-exp-reserved': new Set([
    'issuerLabel',
    'trainName',
    'departureTime',
    'arrivalTime',
    'car',
    'seat',
    'amountYen',
  ]),
  'private-fare': new Set(['issuerLabel', 'amountYen']),
};

function isValidBackupFace(
  raw: unknown,
  expectedKind: MuseumFareProductKind | null,
): raw is MuseumTicketFace {
  if (expectedKind === null || !isRecord(raw)) {
    return false;
  }
  for (const key of Object.keys(raw)) {
    if (!FACE_KEYS.has(key) || FACE_MACHINE_KEY.test(key)) {
      return false;
    }
  }
  if (raw.kind !== expectedKind) {
    return false;
  }
  if (Object.hasOwn(raw, 'styleId') && !isTicketFaceStyleId(raw.styleId)) {
    return false;
  }
  const recorded = RECORDED_FACE_FIELDS[expectedKind];
  const rules: readonly [string, 'string' | 'number', RegExp | null, number][] = [
    ['issuerLabel', 'string', null, 16],
    ['trainName', 'string', null, 24],
    ['departureTime', 'string', FACE_TIME_PATTERN, 5],
    ['arrivalTime', 'string', FACE_TIME_PATTERN, 5],
    ['car', 'string', FACE_CAR_PATTERN, 2],
    ['seat', 'string', FACE_SEAT_PATTERN, 3],
    ['amountYen', 'number', null, 0],
  ];
  for (const [key, valueType, pattern, maxLen] of rules) {
    const field = raw[key];
    if (!isRecord(field)) {
      return false;
    }
    for (const fieldKey of Object.keys(field)) {
      if (!FIELD_KEYS.has(fieldKey)) {
        return false;
      }
    }
    if (typeof field.status !== 'string' || !FACE_STATUSES.has(field.status)) {
      return false;
    }
    if (field.sourceRef !== null && typeof field.sourceRef !== 'string') {
      return false;
    }
    if (typeof field.sourceRef === 'string' && FACE_MARKUP.test(field.sourceRef)) {
      return false;
    }
    if (field.value === null) {
      if (field.status !== 'missing') {
        return false;
      }
      continue;
    }
    if (field.status === 'missing' || !recorded.has(key)) {
      return false;
    }
    if (valueType === 'number') {
      if (
        typeof field.value !== 'number' ||
        !Number.isInteger(field.value) ||
        field.value < 0 ||
        field.value > 999_999
      ) {
        return false;
      }
      continue;
    }
    if (typeof field.value !== 'string' || FACE_MARKUP.test(field.value)) {
      return false;
    }
    if (field.value.length > maxLen || (pattern !== null && !pattern.test(field.value))) {
      return false;
    }
  }
  return true;
}

export const municipalityEvidence = sql.raw(MUNICIPALITY_EVIDENCE_SQL);

export async function exportJourneyJson(db: JourneyDb): Promise<string> {
  const snapshot: JourneyBackup = {
    schemaVersion: SCHEMA_VERSION,
    rides: await db.select().from(rideRecords).orderBy(rideRecords.id),
    rideSegments: await db
      .select()
      .from(rideSegments)
      .orderBy(rideSegments.rideId, rideSegments.segmentId, rideSegments.direction),
    visitedStations: await db
      .select()
      .from(visitedStations)
      .orderBy(visitedStations.rideId, visitedStations.stationId, visitedStations.visitKind),
    municipalityVisits: await db
      .select()
      .from(municipalityVisits)
      .orderBy(municipalityVisits.municipalityCode),
    tickets: await db.select().from(commemorativeTickets).orderBy(commemorativeTickets.id),
    opLog: await db.select().from(syncOpLog).orderBy(syncOpLog.opId),
  };
  return JSON.stringify(snapshot);
}

function groupByRide<T extends { rideId: string }>(rows: readonly T[]): Map<string, T[]> {
  const byRide = new Map<string, T[]>();
  for (const row of rows) {
    const group = byRide.get(row.rideId);
    if (group) {
      group.push(row);
    } else {
      byRide.set(row.rideId, [row]);
    }
  }
  return byRide;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): boolean {
  return typeof value === 'string';
}

function nullableText(value: unknown): boolean {
  return value === null || text(value);
}

function names(value: unknown): boolean {
  return isRecord(value) && ['ja', 'ja_kana', 'en', 'zh'].every((key) => nullableText(value[key]));
}

function validateEntity(row: RideRecord | CommemorativeTicket) {
  if (
    !isRecord(row.externalIds) ||
    !Object.values(row.externalIds).every(text) ||
    !names(row.names) ||
    ![row.validFrom, row.validTo].every(nullableText)
  ) {
    throw new Error('Invalid journey entity fields.');
  }
}

function unique<T>(rows: readonly T[], key: (row: T) => string): Set<string> {
  const keys = new Set(rows.map(key));
  if (keys.size !== rows.length) {
    throw new Error('Duplicate primary key in journey backup.');
  }
  return keys;
}

export function validateSnapshot(input: unknown): JourneyBackup {
  if (!isRecord(input) || !Object.hasOwn(input, 'schemaVersion')) {
    throw new Error('Missing journey backup version.');
  }
  const version = input.schemaVersion;
  if (version !== 1 && version !== SCHEMA_VERSION) {
    throw new JourneyBackupError('UNSUPPORTED_VERSION', 'Unsupported journey JSON backup version.');
  }
  for (const [table, columns] of Object.entries(JOURNEY_BACKUP_COLUMNS)) {
    const requiredColumns = table === 'tickets' ? V1_TICKET_COLUMNS : columns;
    const rows = input[table];
    if (
      !Array.isArray(rows) ||
      rows.some(
        (row) => !isRecord(row) || requiredColumns.some((column) => !Object.hasOwn(row, column)),
      )
    ) {
      throw new Error(`Invalid journey JSON backup table: ${table}.`);
    }
  }

  const rawTickets = input.tickets as Record<string, unknown>[];
  const normalizedTickets: CommemorativeTicket[] = rawTickets.map((row) => {
    const rawKind = Object.hasOwn(row, 'fareProductKind') ? row.fareProductKind : null;
    if (rawKind !== null && !isMuseumFareProductKind(rawKind)) {
      throw new JourneyBackupError(
        'INVALID_BACKUP',
        `Unknown fareProductKind ${JSON.stringify(rawKind)} for ticket ${String(row.id)}.`,
      );
    }
    const rawFace = Object.hasOwn(row, 'face') ? row.face : null;
    const face = rawFace !== null && isValidBackupFace(rawFace, rawKind) ? rawFace : null;
    const partSet = Object.hasOwn(row, 'partSet') ? row.partSet : null;
    return {
      ...(row as unknown as CommemorativeTicket),
      fareProductKind: rawKind,
      face,
      partSet: partSet as CommemorativeTicket['partSet'],
    };
  });

  const snapshot: JourneyBackup = {
    ...(input as unknown as JourneyBackup),
    schemaVersion: SCHEMA_VERSION,
    tickets: normalizedTickets,
  };
  const rideIds = unique(snapshot.rides, ({ id }) => id);
  unique(snapshot.rideSegments, ({ rideId, segmentId, direction }) =>
    JSON.stringify([rideId, segmentId, direction]),
  );
  unique(snapshot.visitedStations, ({ rideId, stationId, visitKind }) =>
    JSON.stringify([rideId, stationId, visitKind]),
  );
  unique(snapshot.municipalityVisits, ({ municipalityCode }) => municipalityCode);
  unique(snapshot.tickets, ({ id }) => id);
  unique(snapshot.opLog, ({ opId }) => opId);

  const segmentsByRide = groupByRide(snapshot.rideSegments);
  const visitsByRide = groupByRide(snapshot.visitedStations);
  if ([...segmentsByRide.keys(), ...visitsByRide.keys()].some((id) => !rideIds.has(id))) {
    throw new Error('A restored segment or station references an unknown ride.');
  }
  for (const ride of snapshot.rides) {
    validateEntity(ride);
    if (
      !Array.isArray(ride.segmentIds) ||
      ![ride.trainNumber, ride.notes].every(nullableText) ||
      ![ride.createdAt, ride.updatedAt].every(text)
    ) {
      throw new Error('Invalid journey ride fields.');
    }
    validateRide(ride, segmentsByRide.get(ride.id) ?? [], visitsByRide.get(ride.id) ?? []);
  }
  for (const visit of snapshot.visitedStations) {
    if (
      visit.municipalityCode !== null &&
      (!isCountableVisit(visit) ||
        typeof visit.municipalityCode !== 'string' ||
        !visit.municipalityCode)
    ) {
      throw new Error('A municipality needs a countable station visit with a municipality code.');
    }
  }
  for (const place of snapshot.municipalityVisits) {
    if (
      ![place.municipalityCode, place.prefectureCode, place.firstVisitedAt].every(text) ||
      !names(place.names) ||
      !visitsByRide
        .get(place.triggeredByRideId)
        ?.some(
          (visit) => isCountableVisit(visit) && visit.municipalityCode === place.municipalityCode,
        )
    ) {
      throw new Error(
        'A restored municipality lacks a countable station visit or valid area data.',
      );
    }
  }
  for (const ticket of snapshot.tickets) {
    validateTicket(ticket);
    validateEntity(ticket);
    if (
      !names(ticket.displayOrigin) ||
      !names(ticket.displayDestination) ||
      !text(ticket.travelDate) ||
      !nullableText(ticket.seatClassLabel) ||
      (ticket.rideId !== null && !rideIds.has(ticket.rideId))
    ) {
      throw new Error('A restored ticket contains invalid fields or references an unknown ride.');
    }
  }
  for (const op of snapshot.opLog) {
    if (
      ![op.opId, op.hlc, op.entityId, op.createdAt].every(text) ||
      ![op.syncedAt, op.payloadJson].every(nullableText) ||
      !['ride', 'ride_segment', 'visited_station', 'municipality_visit', 'ticket'].includes(
        op.entityType,
      ) ||
      !['upsert', 'delete'].includes(op.op)
    ) {
      throw new Error('Invalid sync operation in journey backup.');
    }
    readHlc(op.hlc);
    if (op.payloadJson !== null) {
      JSON.parse(op.payloadJson);
    }
  }
  readConnectionCoverages(snapshot.tickets, snapshot.opLog);
  requireCollectedTickets(snapshot.tickets, snapshot.opLog);
  return snapshot;
}

export function parseJourneyJson(json: string): JourneyBackup {
  try {
    return validateSnapshot(JSON.parse(json));
  } catch (error) {
    if (error instanceof JourneyBackupError) {
      throw error;
    }
    throw new JourneyBackupError(
      'INVALID_BACKUP',
      error instanceof Error ? error.message : 'Invalid journey backup.',
    );
  }
}

export async function restoreJourneyJson(db: JourneyDb, snapshot: JourneyBackup): Promise<void> {
  await db.delete(syncOpLog);
  await db.delete(commemorativeTickets);
  await db.delete(municipalityVisits);
  await db.delete(rideRecords); // Cascades to ride_segments and visited_stations.
  await insertRows(snapshot.rides, (rows) => db.insert(rideRecords).values(rows));
  await insertRows(snapshot.rideSegments, (rows) => db.insert(rideSegments).values(rows));
  await insertRows(snapshot.visitedStations, (rows) => db.insert(visitedStations).values(rows));
  await insertRows(snapshot.municipalityVisits, (rows) =>
    db.insert(municipalityVisits).values(rows),
  );
  await insertRows(snapshot.tickets, (rows) => db.insert(commemorativeTickets).values(rows));
  await insertRows(snapshot.opLog, (rows) => db.insert(syncOpLog).values(rows));
  // The cursor and account belonged to the log that was just replaced.
  await db.delete(syncState).where(ne(syncState.key, INSTALLATION_ID_KEY));

  const orphan = await db
    .select({ code: municipalityVisits.municipalityCode })
    .from(municipalityVisits)
    .where(sql`NOT ${municipalityEvidence}`)
    .limit(1);
  if (orphan.length) {
    throw new Error('A restored municipality lacks a countable station visit.');
  }
}
