import type { FareExplanationStep } from '@senkiro/contracts';
import { type BillingLeg, indexOnRoute, stationsOf } from './route.ts';
import { cite } from './rules.ts';
import { DIFFERENT_LINE_SECTIONS, PARALLEL_CORRIDORS } from './station-tables.ts';
import {
  type PlaceSet,
  parseStationTable,
  placeOf,
  placeSet,
  RULE_STATIONS,
  type StationId,
} from './stations.ts';

/** A stretch ridden on the Shinkansen while the ticket names the parallel line, or vice versa. */
export interface ParallelRide {
  fromStationId: StationId;
  toStationId: StationId;
}

export interface ParallelRideDecision {
  allowed: boolean;
  step: FareExplanationStep;
}

interface DifferentLineSection {
  name: string;
  ends: readonly [StationId, StationId];
  inside: PlaceSet;
}

const sections: readonly DifferentLineSection[] = Object.entries(DIFFERENT_LINE_SECTIONS).map(
  ([name, table]) => {
    const stations = [...parseStationTable(table)];
    // The two ends come first; a station shared by two companies has two IDs.
    const [from, to] = new Set(stations.map(([, station]) => station));
    const idOfEnd = (end = '') => stations.find(([, station]) => station === end)?.[0] as StationId;
    const inside = stations.filter(([, station]) => station !== from && station !== to);
    return {
      name,
      ends: [idOfEnd(from), idOfEnd(to)],
      inside: placeSet(inside.map(([id]) => id)),
    };
  },
);

const corridors = Object.values(PARALLEL_CORRIDORS).map((table) => {
  const places: StationId[] = [];
  for (const id of parseStationTable(table).keys()) {
    if (!places.includes(placeOf(id))) {
      places.push(placeOf(id));
    }
  }
  return places;
});

/** Everything on or next to a corridor: a leg to any other station leaves the pair of lines. */
const onCorridor = placeSet([
  ...corridors.flat(),
  ...sections.flatMap(({ ends }) => ends),
  ...Object.values(DIFFERENT_LINE_SECTIONS).flatMap((table) => [
    ...parseStationTable(table).keys(),
  ]),
]);

/**
 * Stations where the ticket starts, ends or connects to another line. The parallel lines are all
 * trunk lines, so a local line next to a station is a connection as well.
 */
function decisiveStations(route: readonly BillingLeg[]): StationId[] {
  const staysOnCorridor = (leg: BillingLeg | undefined) =>
    leg !== undefined &&
    leg.lineClass !== 'local_line' &&
    onCorridor.has(leg.fromStationId) &&
    onCorridor.has(leg.toStationId);
  return stationsOf(route).filter(
    (_, index) => !staysOnCorridor(route[index - 1]) || !staysOnCorridor(route[index]),
  );
}

/**
 * Whether the tickets run along the corridor between two stations. The corridor lists every
 * Shinkansen station and the stations next to it, so another way round shows at one of the ends.
 */
function followCorridor(
  route: readonly BillingLeg[],
  corridor: readonly StationId[],
  { fromStationId, toStationId }: ParallelRide,
): boolean {
  const start = indexOnRoute(route, fromStationId);
  const end = indexOnRoute(route, toStationId);
  if (start === -1 || end <= start) {
    return false;
  }
  const legs = route.slice(start, end);
  const stations = stationsOf(legs);
  const positions = stations.map((id) => corridor.indexOf(placeOf(id)));
  const known = positions.filter((position) => position !== -1);
  const direction = Math.sign((known.at(-1) ?? 0) - (known[0] ?? 0));
  return (
    [stations.at(1), stations.at(-2)].every((id) => id !== undefined && onCorridor.has(id)) &&
    legs.every(({ lineClass }) => lineClass !== 'local_line') &&
    known.every(
      (position, index) =>
        index === 0 || Math.sign(position - (known[index - 1] ?? 0)) === direction,
    )
  );
}

/**
 * Article 16-2 (2): the station that makes the two lines different ones for this ticket. The ride
 * may reach beyond the ticket when several tickets are used together.
 */
function findSectionConflict(
  route: readonly BillingLeg[],
  corridor: readonly StationId[],
  [low, high]: readonly [number, number],
): { section: DifferentLineSection; stationId: StationId } | null {
  for (const section of sections) {
    const positions = section.ends.map((end) => corridor.indexOf(placeOf(end)));
    const [a = -1, b = -1] = positions;
    const isOverlapping =
      a !== -1 && b !== -1 && Math.max(low, Math.min(a, b)) < Math.min(high, Math.max(a, b));
    if (isOverlapping) {
      const stationId = decisiveStations(route).find((id) => section.inside.has(id));
      if (stationId !== undefined) {
        return { section, stationId };
      }
    }
  }
  return null;
}

/**
 * Article 16-2: whether tickets used together allow riding the parallel line on a stretch. Pass
 * one route per ticket, in travel order, with every station of the line the tickets name.
 */
export function decideParallelRide(
  tickets: readonly (readonly BillingLeg[])[],
  { fromStationId, toStationId }: ParallelRide,
): ParallelRideDecision {
  const refuse = (rule: 'sameLine' | 'separateLine', reason: string): ParallelRideDecision => ({
    allowed: false,
    step: cite(rule, 'REJECTED', reason),
  });
  const corridor = corridors.find((places) =>
    [fromStationId, toStationId].every((id) => places.includes(placeOf(id))),
  );
  const stretch = `${fromStationId}–${toStationId}`;
  if (corridor === undefined) {
    return refuse('separateLine', `${stretch} is not on two lines that count as one.`);
  }
  const ends = [fromStationId, toStationId].map((id) => corridor.indexOf(placeOf(id)));
  const range = [Math.min(...ends), Math.max(...ends)] as const;
  const atami = corridor.indexOf(placeOf(RULE_STATIONS.熱海));
  const tokyo = corridor.indexOf(placeOf(RULE_STATIONS.東京));
  if (atami !== -1 && tokyo !== -1 && range[0] < atami) {
    return refuse(
      'separateLine',
      'Tokyo–Atami: the Shinkansen and the conventional line are different lines with their own fares.',
    );
  }
  if (!followCorridor(tickets.flat(), corridor, { fromStationId, toStationId })) {
    return refuse('sameLine', `The tickets do not name the parallel line all the way ${stretch}.`);
  }
  for (const route of tickets) {
    const conflict = findSectionConflict(route, corridor, range);
    if (conflict !== null) {
      return refuse(
        'sameLine',
        `A ticket starts, ends or connects at ${conflict.stationId}, inside ${conflict.section.name}; there the two lines count as different lines.`,
      );
    }
  }
  return { allowed: true, step: cite('sameLine') };
}
