/**
 * `@senkiro/data-japan/gtfs` — GTFS static files → the `ServiceGraph` of the domain contract.
 *
 * The adapter only carries over what a feed states:
 * - a feed without a known licence that allows redistribution is refused;
 * - stops, routes and agencies need an explicit mapping to SENKIRO IDs; names are never matched;
 * - `trip_id` is an internal ID and never becomes a train number;
 * - approximate times (`timepoint` 0) and missing times are `null`, nothing is interpolated;
 * - trips that cannot be represented are left out and listed in `issues`.
 *
 * It takes file contents and has no I/O, so a caller decides where a feed comes from.
 */
import {
  type DataNature,
  makeLocalizedNames,
  makeSkId,
  type Provenance,
  type ServiceGraph,
  type ServicePattern,
  type SkId,
  type SourceRecord,
  type StopTime,
  serviceTimeToMinutes,
  type Trip,
  type TripDirection,
} from '@senkiro/contracts';

export type GtfsRow = Readonly<Record<string, string>>;

/** Parses one GTFS CSV file (RFC 4180 quoting, optional BOM, LF or CRLF). */
export function parseGtfsCsv(text: string, file = 'CSV'): GtfsRow[] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = '';
  let quoted = false;
  const source = text.startsWith('\uFEFF') ? text.slice(1) : text;
  const endField = (): void => {
    record.push(field);
    field = '';
  };
  const endRecord = (): void => {
    endField();
    if (record.length > 1 || record[0] !== '') {
      records.push(record);
    }
    record = [];
  };
  for (let i = 0; i < source.length; i++) {
    const char = source[i] as string;
    if (quoted) {
      if (char !== '"') {
        field += char;
      } else if (source[i + 1] === '"') {
        field += '"';
        i += 1;
      } else {
        quoted = false;
      }
    } else if (char === '"' && field === '') {
      quoted = true;
    } else if (char === ',') {
      endField();
    } else if (char === '\n') {
      endRecord();
    } else if (char !== '\r') {
      field += char;
    }
  }
  if (quoted) {
    throw new Error(`${file}: a quoted field is not closed`);
  }
  if (field !== '' || record.length > 0) {
    endRecord();
  }
  const [header, ...rows] = records;
  if (header === undefined) {
    throw new Error(`${file} is empty`);
  }
  const names = header.map((name) => name.trim());
  return rows.map((row, index) => {
    if (row.length > names.length) {
      throw new Error(`${file} line ${index + 2}: more fields than columns`);
    }
    return Object.fromEntries(names.map((name, i) => [name, (row[i] ?? '').trim()]));
  });
}

/** File name → content. `calendar.txt` or `calendar_dates.txt` may be missing, not both. */
export type GtfsFiles = Readonly<Record<string, string>>;

export interface GtfsOptions {
  /** `<scope>` of the new trip, service and stop-time IDs, e.g. `gtfs-demo`. */
  readonly scope: string;
  /** Where the feed comes from and under which licence; carried into the result. */
  readonly source: SourceRecord;
  /** `synthetic` marks every trip `demo_synthetic`. */
  readonly dataNature: Extract<DataNature, 'official' | 'licensed-third-party' | 'synthetic'>;
  /** `stop_id` (or its `parent_station`) → station. */
  readonly stationIds: ReadonlyMap<string, SkId<'station'>>;
  /** `route_id` → lines the route runs on. */
  readonly lineIds: ReadonlyMap<string, readonly SkId<'line'>[]>;
  /** `agency_id` → operator; a feed with one agency may leave the ID blank (`''`). */
  readonly operatorIds: ReadonlyMap<string, SkId<'operator'>>;
  /** Printed category, e.g. 快速. Default: `route_long_name`, else `route_short_name`. */
  readonly serviceCategoryOf?: (route: GtfsRow, trip: GtfsRow) => string;
  /** GTFS gives `direction_id` no meaning, so the default is `unknown`. */
  readonly directionOf?: (route: GtfsRow, trip: GtfsRow) => TripDirection;
}

export interface GtfsCalendar {
  /** GTFS `service_id`, as used in `Trip.calendarId`. */
  readonly calendarId: string;
  /** Monday first; all false when only single dates are listed. */
  readonly weekdays: readonly boolean[];
  /** ISO dates; `null` when the calendar has only single dates. */
  readonly startDate: string | null;
  readonly endDate: string | null;
  readonly addedDates: readonly string[];
  readonly removedDates: readonly string[];
}

export type GtfsIssueCode =
  | 'UNMAPPED_STOP'
  | 'UNMAPPED_ROUTE'
  | 'UNMAPPED_AGENCY'
  | 'UNKNOWN_CALENDAR'
  | 'FREQUENCY_BASED_TRIP'
  | 'INVALID_STOP_TIMES'
  | 'APPROXIMATE_TIMES';

export interface GtfsIssue {
  readonly code: GtfsIssueCode;
  /** `trip_id`, `route_id` or `stop_id` the issue is about. */
  readonly id: string;
  readonly detail: string;
}

export interface GtfsConversion {
  readonly source: SourceRecord;
  readonly serviceGraph: ServiceGraph;
  readonly calendars: readonly GtfsCalendar[];
  /** Everything left out or weakened. `APPROXIMATE_TIMES` keeps the trip; the others drop it. */
  readonly issues: readonly GtfsIssue[];
}

function assertLicensed(source: SourceRecord): void {
  const blank = (value: string | null): boolean =>
    value === null || value.trim() === '' || value.trim().toLowerCase() === 'unknown';
  if (blank(source.license) || blank(source.attributionText)) {
    throw new Error(`${source.id}: a timetable needs a known licence and an attribution`);
  }
  if (source.redistribution === 'no' || source.redistribution === 'unknown') {
    throw new Error(`${source.id}: redistribution is "${source.redistribution}"`);
  }
}

/** FNV-1a (64 bit) over UTF-16 code units, as 16 hex digits: a slug for IDs with other characters. */
function hash(value: string): string {
  let result = 0xcbf29ce484222325n;
  for (let i = 0; i < value.length; i++) {
    const unit = value.charCodeAt(i);
    for (const byte of [unit & 0xff, unit >> 8]) {
      result = ((result ^ BigInt(byte)) * 0x100000001b3n) & 0xffffffffffffffffn;
    }
  }
  return result.toString(16).padStart(16, '0');
}

const slug = (raw: string): string => (/^[a-z0-9-]+$/.test(raw) ? raw : `h-${hash(raw)}`);

function isoDate(value: string, file: string): string {
  const match = /^(\d{4})(\d{2})(\d{2})$/.exec(value);
  if (match === null) {
    throw new Error(`${file}: not a GTFS date: "${value}"`);
  }
  return `${match[1]}-${match[2]}-${match[3]}`;
}

/** `5:03:00` → `05:03:00`; `null` when the field is blank, `undefined` when it is not a time. */
function serviceTime(value: string | undefined): string | null | undefined {
  if (value === undefined || value === '') {
    return null;
  }
  const padded = value.length === 7 ? `0${value}` : value;
  return serviceTimeToMinutes(padded) === null ? undefined : padded;
}

const seconds = (time: string): number => {
  const [h = 0, m = 0, s = 0] = time.split(':').map(Number);
  return h * 3600 + m * 60 + s;
};

function table(files: GtfsFiles, file: string, columns: readonly string[]): GtfsRow[] {
  const text = files[file];
  if (text === undefined) {
    throw new Error(`The feed has no ${file}`);
  }
  const rows = parseGtfsCsv(text, file);
  const missing = columns.filter((name) => rows[0] !== undefined && !(name in rows[0]));
  if (missing.length > 0) {
    throw new Error(`${file} has no column ${missing.join(', ')}`);
  }
  return rows;
}

function keyed(rows: readonly GtfsRow[], column: string, file: string): Map<string, GtfsRow> {
  const map = new Map<string, GtfsRow>();
  for (const row of rows) {
    const id = row[column] ?? '';
    if (map.has(id)) {
      throw new Error(`${file}: ${column} "${id}" appears twice`);
    }
    map.set(id, row);
  }
  return map;
}

const WEEKDAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;

function readCalendars(files: GtfsFiles): Map<string, GtfsCalendar> {
  if (files['calendar.txt'] === undefined && files['calendar_dates.txt'] === undefined) {
    throw new Error('The feed has neither calendar.txt nor calendar_dates.txt');
  }
  const calendars = new Map<string, GtfsCalendar>();
  const rows =
    files['calendar.txt'] === undefined
      ? []
      : table(files, 'calendar.txt', ['service_id', ...WEEKDAYS, 'start_date', 'end_date']);
  for (const [id, row] of keyed(rows, 'service_id', 'calendar.txt')) {
    calendars.set(id, {
      calendarId: id,
      weekdays: WEEKDAYS.map((day) => row[day] === '1'),
      startDate: isoDate(row.start_date ?? '', 'calendar.txt'),
      endDate: isoDate(row.end_date ?? '', 'calendar.txt'),
      addedDates: [],
      removedDates: [],
    });
  }
  const exceptions =
    files['calendar_dates.txt'] === undefined
      ? []
      : table(files, 'calendar_dates.txt', ['service_id', 'date', 'exception_type']);
  for (const row of exceptions) {
    const id = row.service_id ?? '';
    const date = isoDate(row.date ?? '', 'calendar_dates.txt');
    const current = calendars.get(id) ?? {
      calendarId: id,
      weekdays: WEEKDAYS.map(() => false),
      startDate: null,
      endDate: null,
      addedDates: [],
      removedDates: [],
    };
    if (row.exception_type !== '1' && row.exception_type !== '2') {
      throw new Error(`calendar_dates.txt: exception_type "${row.exception_type}"`);
    }
    const key = row.exception_type === '1' ? 'addedDates' : 'removedDates';
    calendars.set(id, { ...current, [key]: [...current[key], date].sort() });
  }
  return calendars;
}

interface ReadStop {
  readonly stationId: SkId<'station'>;
  readonly sequence: number;
  readonly arrivalTime: string | null;
  readonly departureTime: string | null;
  readonly platformNumber: string | null;
}

export function convertGtfs(files: GtfsFiles, options: GtfsOptions): GtfsConversion {
  assertLicensed(options.source);
  const agencies = table(files, 'agency.txt', ['agency_name']);
  const stops = keyed(table(files, 'stops.txt', ['stop_id']), 'stop_id', 'stops.txt');
  const routes = keyed(table(files, 'routes.txt', ['route_id']), 'route_id', 'routes.txt');
  const trips = keyed(
    table(files, 'trips.txt', ['route_id', 'service_id', 'trip_id']),
    'trip_id',
    'trips.txt',
  );
  const calendars = readCalendars(files);
  const frequencyTrips = new Set(
    files['frequencies.txt'] === undefined
      ? []
      : table(files, 'frequencies.txt', ['trip_id']).map((row) => row.trip_id),
  );
  const stopTimesByTrip = new Map<string, GtfsRow[]>();
  for (const row of table(files, 'stop_times.txt', [
    'trip_id',
    'arrival_time',
    'departure_time',
    'stop_id',
    'stop_sequence',
  ])) {
    const id = row.trip_id ?? '';
    const list = stopTimesByTrip.get(id);
    if (list === undefined) {
      stopTimesByTrip.set(id, [row]);
    } else {
      list.push(row);
    }
  }

  const issues: GtfsIssue[] = [];
  const seenIssues = new Set<string>();
  const report = (code: GtfsIssueCode, id: string, detail: string): void => {
    if (!seenIssues.has(`${code}|${id}`)) {
      seenIssues.add(`${code}|${id}`);
      issues.push({ code, id, detail });
    }
  };
  const provenance: Provenance = {
    sourceIds: [options.source.id],
    dataNature: options.dataNature,
    lastVerifiedAt: options.source.retrievedAt,
  };
  const singleAgency = agencies.length === 1 ? (agencies[0]?.agency_id ?? '') : undefined;

  /** Passenger stops of a trip in order, or `null` after reporting why it cannot be used. */
  const readStops = (tripId: string): ReadStop[] | null => {
    const rows = [...(stopTimesByTrip.get(tripId) ?? [])].sort(
      (a, b) => Number(a.stop_sequence) - Number(b.stop_sequence),
    );
    const result: ReadStop[] = [];
    let previous = -1;
    let lastSequence = -1;
    let approximate = 0;
    for (const row of rows) {
      const stopId = row.stop_id ?? '';
      const sequence = Number(row.stop_sequence);
      const invalid = (detail: string): null => {
        report('INVALID_STOP_TIMES', tripId, `stop_sequence ${row.stop_sequence}: ${detail}`);
        return null;
      };
      if (row.stop_sequence === '' || !Number.isInteger(sequence) || sequence <= lastSequence) {
        return invalid('not a whole number that increases');
      }
      lastSequence = sequence;
      const arrival = serviceTime(row.arrival_time);
      const departure = serviceTime(row.departure_time);
      if (arrival === undefined || departure === undefined) {
        return invalid(`unreadable time "${row.arrival_time}" / "${row.departure_time}"`);
      }
      for (const time of [arrival, departure]) {
        if (time !== null) {
          if (seconds(time) < previous) {
            return invalid(`${time} is earlier than the stop before`);
          }
          previous = seconds(time);
        }
      }
      if (row.pickup_type === '1' && row.drop_off_type === '1') {
        continue; // Passengers can neither board nor alight: not a stop in the contract.
      }
      const stop = stops.get(stopId);
      if (stop === undefined) {
        return invalid(`stop "${stopId}" is not in stops.txt`);
      }
      const stationId =
        options.stationIds.get(stopId) ?? options.stationIds.get(stop.parent_station ?? '');
      if (stationId === undefined) {
        report('UNMAPPED_STOP', stopId, `${stop.stop_name ?? ''}: no station mapping`);
        return null;
      }
      const exact = row.timepoint !== '0';
      if (!exact && (arrival !== null || departure !== null)) {
        approximate += 1;
      }
      result.push({
        stationId,
        sequence,
        arrivalTime: exact ? arrival : null,
        departureTime: exact ? departure : null,
        platformNumber: stop.platform_code || null,
      });
    }
    if (result.length < 2) {
      report('INVALID_STOP_TIMES', tripId, `${result.length} passenger stops`);
      return null;
    }
    if (approximate > 0) {
      report('APPROXIMATE_TIMES', tripId, `${approximate} approximate stop times set to null`);
    }
    return result;
  };

  const patterns = new Map<string, ServicePattern>();
  const outTrips: Trip[] = [];
  const outStopTimes: StopTime[] = [];
  for (const [tripId, trip] of [...trips].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const routeId = trip.route_id ?? '';
    const route = routes.get(routeId);
    const lineIds = options.lineIds.get(routeId);
    if (route === undefined || lineIds === undefined || lineIds.length === 0) {
      report('UNMAPPED_ROUTE', routeId, route === undefined ? 'not in routes.txt' : 'no line');
      continue;
    }
    const agencyId = route.agency_id || singleAgency;
    const operatorId = agencyId === undefined ? undefined : options.operatorIds.get(agencyId);
    if (operatorId === undefined) {
      report('UNMAPPED_AGENCY', agencyId ?? '', `route ${routeId}: no operator`);
      continue;
    }
    const calendarId = trip.service_id ?? '';
    const calendar = calendars.get(calendarId);
    if (calendar === undefined) {
      report('UNKNOWN_CALENDAR', tripId, `service_id "${calendarId}" has no calendar`);
      continue;
    }
    if (frequencyTrips.has(tripId)) {
      report('FREQUENCY_BASED_TRIP', tripId, 'frequencies.txt gives headways, not a timetable');
      continue;
    }
    const tripStops = readStops(tripId);
    if (tripStops === null) {
      continue;
    }
    const category =
      options.serviceCategoryOf?.(route, trip) ||
      route.route_long_name ||
      route.route_short_name ||
      '';
    const direction = options.directionOf?.(route, trip) ?? 'unknown';
    const stopStationIds = tripStops.map((s) => s.stationId);
    const patternKey = JSON.stringify([routeId, category, direction, stopStationIds]);
    let pattern = patterns.get(patternKey);
    if (pattern === undefined) {
      pattern = {
        id: makeSkId('service', options.scope, `p-${hash(patternKey)}`),
        externalIds: { gtfsRoute: routeId },
        names: makeLocalizedNames({ ja: category }),
        provenance,
        validFrom: null,
        validTo: null,
        operatorId,
        railLineIds: [...lineIds],
        serviceCategory: category,
        stopStationIds,
        throughServiceId: null,
      };
      patterns.set(patternKey, pattern);
    }
    const tripSlug = slug(tripId);
    const names = makeLocalizedNames({ ja: trip.trip_headsign || category });
    const id = makeSkId('trip', options.scope, tripSlug);
    outTrips.push({
      id,
      externalIds: { gtfsTrip: tripId },
      names,
      provenance,
      validFrom: calendar.startDate,
      validTo: calendar.endDate,
      servicePatternId: pattern.id,
      trainNumber: trip.trip_short_name || null,
      direction,
      calendarId,
      schedulePrecision: options.dataNature === 'synthetic' ? 'demo_synthetic' : 'timetable',
    });
    for (const stop of tripStops) {
      outStopTimes.push({
        id: makeSkId('stoptime', options.scope, `${tripSlug}-${stop.sequence}`),
        externalIds: {},
        names,
        provenance,
        validFrom: calendar.startDate,
        validTo: calendar.endDate,
        tripId: id,
        ...stop,
      });
    }
  }
  const ids = [...outTrips, ...outStopTimes, ...patterns.values()].map((item) => item.id);
  if (new Set(ids).size !== ids.length) {
    throw new Error('Two records of the feed would share an ID');
  }
  const used = new Set(outTrips.map((trip) => trip.calendarId));
  return {
    source: options.source,
    serviceGraph: {
      servicePatterns: [...patterns.values()],
      trips: outTrips,
      stopTimes: outStopTimes,
      throughServices: [],
    },
    calendars: [...calendars.values()].filter((calendar) => used.has(calendar.calendarId)),
    issues,
  };
}
