/** What the views show of a pack: trains between two stations, and departures of one station. */
import type { SkId } from '@senkiro/contracts';
import type { Timetable, TimetableCall } from '@senkiro/route-engine';
import type { LoadedTimetable } from './load-timetable.ts';

export interface Train {
  id: string;
  line: string;
  calendarId: string;
  validFrom: string | null;
  departs: string;
  /** Null where the operator gives none. */
  arrives: string | null;
  /** The operator gives one time per station and does not say which of the two it is. */
  singleTimes: boolean;
  terminal: string;
  stops: readonly TimetableCall[];
}

type Search = LoadedTimetable['search'];
type StationId = SkId<'station'>;

function trainOf(service: ReturnType<Search>['services'][number]): Train {
  const last = service.stops[service.stops.length - 1];
  const published = last?.[3] ?? null;
  return {
    id: service.id,
    line: service.line,
    calendarId: service.calendarId,
    validFrom: service.validFrom,
    departs: service.at,
    arrives: last?.[1] ?? published,
    singleTimes: published !== null,
    terminal: service.terminal,
    stops: service.stops,
  };
}

/** Every direct train of a service day, in order of departure. */
export function directTrains(
  { search }: LoadedTimetable,
  from: string,
  to: string,
  date: string,
): Train[] {
  return search(from as StationId, date, '00:00', to as StationId).services.map(trainOf);
}

/** Whether any train of the pack runs from one station to the other without a change. */
export function hasDirect({ trips }: Timetable, from: string, to: string): boolean {
  return trips.some(({ stops }) => {
    const start = stops.findIndex(([id]) => id === from);
    return start >= 0 && stops.some(([id], i) => i > start && id === to);
  });
}

export interface Departure {
  key: string;
  at: string;
  /** The operator's sign next to the minute, explained by the legend. */
  mark: string | null;
  train: Train | null;
}

export interface DepartureBoard {
  key: string;
  line: string;
  /** Heading as printed by the operator, or the stations the trains head for. */
  label: string | null;
  towards: string[];
  nextStop: string | null;
  legend: string | null;
  validFrom: string | null;
  calendarId: string;
  departures: Departure[];
}

/**
 * Departures by direction. Printed station tables stay one board each and are never joined into
 * trains; train tables are grouped by line and the next station they call at.
 */
export function departureBoards(
  { search }: LoadedTimetable,
  station: string,
  date: string,
): DepartureBoard[] {
  const { services, boards } = search(station as StationId, date, '00:00');
  const groups = new Map<string, DepartureBoard>();
  for (const service of services) {
    const next = service.stops[1]?.[0];
    if (next === undefined) {
      continue;
    }
    const key = `${service.line}|${next}`;
    const group: DepartureBoard = groups.get(key) ?? {
      key,
      line: service.line,
      label: null,
      towards: [],
      nextStop: next,
      legend: null,
      validFrom: service.validFrom,
      calendarId: service.calendarId,
      departures: [],
    };
    groups.set(key, group);
    if (!group.towards.includes(service.terminal)) {
      group.towards.push(service.terminal);
    }
    group.departures.push({ key: service.id, at: service.at, mark: null, train: trainOf(service) });
  }
  return [
    ...boards.map((board) => ({
      key: board.id,
      line: board.line,
      label: board.label,
      towards: [],
      nextStop: null,
      legend: board.legend,
      validFrom: board.validFrom,
      calendarId: board.calendarId,
      departures: board.departures.map(([at, mark], i) => ({
        key: `${at}-${i}`,
        at,
        mark,
        train: null,
      })),
    })),
    ...groups.values(),
  ];
}

/** Rows of a printed timetable: the hour, then its minutes. Hours run on past midnight. */
export function byHour(departures: readonly Departure[]): { hour: number; items: Departure[] }[] {
  const rows = new Map<number, Departure[]>();
  for (const departure of departures) {
    const hour = Number(departure.at.slice(0, 2));
    rows.set(hour, [...(rows.get(hour) ?? []), departure]);
  }
  return [...rows].sort(([a], [b]) => a - b).map(([hour, items]) => ({ hour, items }));
}
