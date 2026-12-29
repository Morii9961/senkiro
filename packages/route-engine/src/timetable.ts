/// <reference lib="dom" />
import {
  type AppRegion,
  assertResourcePackFiles,
  findResourcePackFile,
  isServiceTime,
  makeLocalizedNames,
  parseResourcePackIndex,
  type ServiceCalendar,
  type ServiceGraph,
  type SkId,
  serviceCalendarRunsOn,
} from '@senkiro/contracts';
import { dayTypeOf, serviceDate } from './calendar.ts';

type Station = SkId<'station'>;
export type TimetableCall = [
  station: Station,
  arrival: string | null,
  departure: string | null,
  publishedTime?: string,
];
interface Row {
  id: string;
  line: string;
  lineIds: SkId<'line'>[];
  calendarId: string;
  validFrom: string | null;
}
interface Train extends Row {
  stops: TimetableCall[];
}
interface Board extends Row {
  station: Station;
  label: string;
  legend: string | null;
  departures: [string, string | null][];
  alsoFrom: string[];
}
export interface Timetable {
  operator: string;
  operatorId: SkId<'operator'>;
  stations: Record<Station, string>;
  calendars: ServiceCalendar[];
  excludedDates: string[];
  trips: Train[];
  boards: Board[];
}

/** Use the pinned Git index as the trust anchor, including for a network download. */
export async function readTimetable(
  index: unknown,
  bytes: Uint8Array<ArrayBuffer>,
): Promise<Timetable> {
  const pack = parseResourcePackIndex(index);
  const file = findResourcePackFile(pack, 'service.json');
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const sha256 = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
  assertResourcePackFiles([file], [{ path: file.path, bytes: bytes.length, sha256 }]);
  const data: Timetable = JSON.parse(new TextDecoder().decode(bytes));
  if (pack.kind !== 'timetable' || pack.packId !== `timetables/${data.operator}`) {
    throw Error('Wrong timetable');
  }
  return data;
}

export function calendarResolver(calendars: readonly ServiceCalendar[]) {
  const map = new Map(calendars.map((c) => [c.calendarId, c]));
  return (id: string, date: string) => {
    const c = map.get(id);
    if (!c || !serviceDate(date)) {
      return null;
    }
    return serviceCalendarRunsOn(
      c,
      date,
      date >= '2026-01-01' && date <= '2027-12-31' ? dayTypeOf(date) : undefined,
    );
  };
}

/** The calendars that run on a service date, in the order of the pack. */
export function timetableCalendars(data: Timetable, date: string): ServiceCalendar[] {
  const runs = calendarResolver(data.calendars);
  return data.excludedDates.includes(date)
    ? []
    : data.calendars.filter((c) => runs(c.calendarId, date));
}

/** Direct services even where no physical track graph is available. Never join station boards. */
export function timetableSearch(data: Timetable) {
  const runs = calendarResolver(data.calendars);
  const rows = new Map<Station, { train: Train; position: number }[]>();
  for (const train of data.trips) {
    train.stops.forEach(([id], position) => {
      const list = rows.get(id) ?? [];
      list.push({ train, position });
      rows.set(id, list);
    });
  }
  return (origin: Station, date: string, time: string, destination?: Station) => {
    if (!serviceDate(date) || !isServiceTime(time)) {
      throw new RangeError('Invalid timetable query');
    }
    const threshold = time.length === 5 ? `${time}:00` : time;
    if (
      data.excludedDates.includes(date) ||
      !data.stations[origin] ||
      (destination && !data.stations[destination])
    ) {
      return { status: 'MISSING_DATA' as const, services: [], boards: [] };
    }
    const enabled = new Set(
      data.calendars.filter((c) => runs(c.calendarId, date)).map((c) => c.calendarId),
    );
    const valid = (r: Row) => enabled.has(r.calendarId) && (!r.validFrom || r.validFrom <= date);
    const boards = data.boards
      .filter((b) => b.station === origin && valid(b))
      .map((b) => ({ ...b, departures: b.departures.filter(([at]) => at >= threshold) }));
    const services = [];
    let covered = false;
    for (const { train, position } of rows.get(origin) ?? []) {
      if (!valid(train)) {
        continue;
      }
      const from = train.stops[position];
      if (!from || position === train.stops.length - 1) {
        continue;
      }
      const to = destination
        ? train.stops.findIndex(([id], i) => i > position && id === destination)
        : train.stops.length - 1;
      // A loop train calls at the origin again before the destination: board it there.
      const again = train.stops.findIndex(([id], i) => i > position && id === origin);
      if (to < 0 || (destination && again > 0 && again < to)) {
        continue;
      }
      const at = from[2] ?? from[3];
      if (!at) {
        continue;
      }
      covered = true;
      if (at < threshold) {
        continue;
      }
      services.push({
        id: train.id,
        line: train.line,
        lineIds: train.lineIds,
        calendarId: train.calendarId,
        validFrom: train.validFrom,
        /** Last call in this operator's data; a through train may run on beyond it. */
        terminal: train.stops[train.stops.length - 1]?.[0] ?? origin,
        at,
        stops: train.stops.slice(position, to + 1),
        schedulePrecision: 'timetable' as const,
      });
    }
    services.sort((a, b) => a.at.localeCompare(b.at));
    const status = services.length
      ? 'OK'
      : boards.some((b) => b.departures.length)
        ? 'DEPARTURES_ONLY'
        : covered || boards.length
          ? 'NO_ROUTE'
          : 'MISSING_DATA';
    return { status, services, boards };
  };
}

/** Only explicit arrival/departure pairs enter RAPTOR. Single-event tables remain searchable above. */
export function timetableGraph(data: Timetable, region?: AppRegion): ServiceGraph {
  const expected = data.operator === 'kobe' ? 'kansai' : data.operator === 'toei' ? 'kanto' : null;
  if (!expected || (region !== undefined && region !== expected)) {
    return { servicePatterns: [], trips: [], stopTimes: [], throughServices: [] };
  }
  const graph: ServiceGraph = {
    calendars: data.calendars.map((c) => ({
      ...c,
      removedDates: [...c.removedDates, ...data.excludedDates],
    })),
    servicePatterns: [],
    trips: [],
    stopTimes: [],
    throughServices: [],
  };
  const patterns = new Map<string, SkId<'service'>>();
  const scope = `tt-${data.operator}`;
  const provenance = {
    dataNature: 'official' as const,
    lastVerifiedAt: '2026-12-26',
    sourceIds: [`sk:source:jp:timetable-${data.operator}`, 'sk:source:jp:mlit-ksj-n02-25'],
  };
  for (const t of data.trips) {
    if (data.operator !== 'kobe' && (!t.stops.some((s) => s[1]) || !t.stops.some((s) => s[2]))) {
      continue;
    }
    const stopStationIds = t.stops.map((s) => s[0]);
    const key = JSON.stringify([t.lineIds, stopStationIds]);
    const base = {
      externalIds: {},
      provenance,
      names: makeLocalizedNames({ ja: t.line }),
      validFrom: t.validFrom,
      validTo: null,
    };
    let servicePatternId = patterns.get(key);
    if (!servicePatternId) {
      servicePatternId = `sk:service:${scope}:${patterns.size}`;
      patterns.set(key, servicePatternId);
      graph.servicePatterns.push({
        ...base,
        id: servicePatternId,
        operatorId: data.operatorId,
        railLineIds: t.lineIds,
        serviceCategory: t.line,
        stopStationIds,
        throughServiceId: null,
      });
    }
    const tripId: SkId<'trip'> = `sk:trip:${scope}:${graph.trips.length}`;
    graph.trips.push({
      ...base,
      id: tripId,
      servicePatternId,
      externalIds: { sourceTrip: t.id },
      trainNumber: null,
      direction: 'unknown',
      calendarId: t.calendarId,
      schedulePrecision: 'timetable',
    });
    for (const [
      sequence,
      [stationId, arrivalTime, departureTime, publishedTime],
    ] of t.stops.entries()) {
      graph.stopTimes.push({
        ...base,
        id: `sk:stoptime:${scope}:${graph.stopTimes.length}`,
        tripId,
        stationId,
        sequence,
        arrivalTime,
        departureTime,
        ...(publishedTime ? { publishedTime } : {}),
        platformNumber: null,
      });
    }
  }
  return graph;
}
