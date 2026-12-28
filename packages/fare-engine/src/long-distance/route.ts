import type {
  LineClass,
  PathLeg,
  ResolvedPath,
  SkId,
  UnpricedFareQuoteStatus,
} from '@senkiro/contracts';
import { BRANCH_TURNBACKS, PARALLEL_CORRIDORS } from './station-tables.ts';
import {
  CENTRAL_TOKYO_NETWORK,
  parseStationTable,
  placeOf,
  RULE_STATIONS,
  type StationId,
  samePlace,
} from './stations.ts';
import type { JrDistance } from './tariffs.ts';

/**
 * One leg of the route. Conventional legs join neighbouring stations, or at least never jump over
 * a junction; Shinkansen legs may run from stop to stop. Every km value comes from the caller's
 * source, never from coordinates.
 */
export interface LongDistanceLeg extends PathLeg {
  /**
   * 換算キロ or 擬制キロ of a local line, and the fare-calculation km of a trunk leg that differs
   * from its operating km (Shinkansen Shin-Iwakuni–Tokuyama, Article 69 (3)). `null` = unknown.
   */
  fareKm?: number | null;
  /** Ridden on a limited express of a conventional line; Article 156 (2) ホ asks for it. */
  isLimitedExpress?: boolean;
}

/** What pricing needs of a leg; also used for sections that are billed over another line. */
export interface BillingLeg {
  fromStationId: StationId;
  toStationId: StationId;
  operatorId: SkId<'operator'>;
  operatingKm: number | null;
  fareKm?: number | null;
  isShinkansen: boolean;
  lineClass: LineClass;
  /** Ridden on a limited express of a conventional line; Article 156 (2) ホ asks for it. */
  isLimitedExpress?: boolean;
}

/**
 * Where the operating km come from. The engine asks only for what the given route does not
 * contain; `null` means "not known" and leads to `MISSING_DATA`.
 */
export interface OperatingKmSource {
  /**
   * The calculation route between two stations, following `along` as far as possible. Needed when
   * a fare is counted from a central station that the route itself does not pass.
   */
  calculationRoute(query: {
    fromStationId: StationId;
    toStationId: StationId;
    along: readonly BillingLeg[];
  }): readonly LongDistanceLeg[] | null;
  /**
   * Shortest operating km between two stations inside the central Tokyo network of Article 70.
   * Needed when a route passes through that network.
   */
  kmThroughCentralTokyo?(query: {
    fromStationId: StationId;
    toStationId: StationId;
  }): number | null;
  /**
   * Operating km from `fromStationId` through `toStationId` to the first station outside the
   * Nagoya accessibility-charge section in the same direction (Article 79 (2)). `'none'` when the line ends inside the section.
   */
  kmToFirstStationOutside?(query: {
    fromStationId: StationId;
    toStationId: StationId;
  }): number | 'none' | null;
}

export type JrCompany = 'hokkaido' | 'east' | 'central' | 'west' | 'shikoku' | 'kyushu';

export const JR_OPERATORS = {
  hokkaido: 'sk:operator:jp:ksj-75fa109132',
  east: 'sk:operator:jp:jr-east',
  central: 'sk:operator:jp:jr-central',
  west: 'sk:operator:jp:jr-west',
  shikoku: 'sk:operator:jp:ksj-da98884836',
  kyushu: 'sk:operator:jp:ksj-17d69347c6',
} as const satisfies Record<JrCompany, SkId<'operator'>>;

const companies = new Map<string, JrCompany>(
  Object.entries(JR_OPERATORS).map(([company, id]) => [id, company as JrCompany]),
);

export function jrCompanyOf(operatorId: string): JrCompany | null {
  return companies.get(operatorId) ?? null;
}

export interface RouteIssue {
  status: UnpricedFareQuoteStatus;
  reason: string;
}

const SAME_STATION =
  'Origin and destination are the same station, and the route is not one closed loop between them.';

/**
 * Whether a route comes back to its first station without touching any other station twice. One
 * ticket covers it: Article 68 (4) cuts at the station that closes the loop, which is the end.
 */
export function isClosedLoop(route: readonly BillingLeg[]): boolean {
  const [first, last] = [route[0], route.at(-1)];
  return (
    first !== undefined &&
    last !== undefined &&
    route.length > 1 &&
    samePlace(first.fromStationId, last.toStationId) &&
    cutAtLoopsAndTurnbacks(route).length === 1
  );
}

/** The first problem that keeps a route from being read as one JR calculation route. */
export function findRouteIssue(
  route: readonly BillingLeg[],
  originStationId: StationId,
  destinationStationId: StationId,
): RouteIssue | null {
  const first = route[0];
  const last = route.at(-1);
  if (first === undefined || last === undefined) {
    return { status: 'MISSING_DATA', reason: 'The calculation route has no legs.' };
  }
  if (
    !samePlace(first.fromStationId, originStationId) ||
    !samePlace(last.toStationId, destinationStationId)
  ) {
    return { status: 'ERROR', reason: 'The route does not connect the requested stations.' };
  }
  for (const [index, leg] of route.entries()) {
    const previous = route[index - 1];
    if (previous !== undefined && !samePlace(previous.toStationId, leg.fromStationId)) {
      return {
        status: 'ERROR',
        reason: `The route has a gap between ${previous.toStationId} and ${leg.fromStationId}.`,
      };
    }
    if (jrCompanyOf(leg.operatorId) === null) {
      return {
        status: 'NOT_APPLICABLE',
        reason: `${leg.operatorId} is not a JR company; JR fares do not cover its section.`,
      };
    }
    if (!['trunk', 'local_line', 'shinkansen'].includes(leg.lineClass)) {
      return {
        status: 'MISSING_DATA',
        reason: `It is not known whether ${leg.fromStationId}–${leg.toStationId} is a trunk or a local line.`,
      };
    }
    if (leg.operatingKm === null || !Number.isFinite(leg.operatingKm) || leg.operatingKm <= 0) {
      return {
        status: 'MISSING_DATA',
        reason: `No source gives the operating km of ${leg.fromStationId}–${leg.toStationId}.`,
      };
    }
  }
  return samePlace(originStationId, destinationStationId) && !isClosedLoop(route)
    ? { status: 'NOT_APPLICABLE', reason: SAME_STATION }
    : null;
}

/** Sum in tenths of a kilometre, free of floating-point residue. */
export function sumKm(values: readonly number[]): number {
  return Math.round(values.reduce((sum, value) => sum + value, 0) * 1000) / 1000;
}

export function operatingKmOf(route: readonly BillingLeg[]): number {
  return sumKm(route.map(({ operatingKm }) => operatingKm ?? Number.NaN));
}

/** Trunk, local or mixed distance of some legs, for the fare tables. */
export function distanceOf(legs: readonly BillingLeg[]): JrDistance {
  const isLocal = ({ lineClass }: BillingLeg) => lineClass === 'local_line';
  const differs = ({ fareKm, operatingKm }: BillingLeg) =>
    typeof fareKm === 'number' && fareKm !== operatingKm;
  const kind = legs.every(isLocal)
    ? 'local'
    : legs.some((leg) => isLocal(leg) || differs(leg))
      ? 'mixed'
      : 'trunk';
  const fareKms = legs.map((leg) => (isLocal(leg) ? leg.fareKm : (leg.fareKm ?? leg.operatingKm)));
  return {
    kind,
    operatingKm: operatingKmOf(legs),
    fareKm: fareKms.every((km) => typeof km === 'number') ? sumKm(fareKms) : null,
  };
}

/** Station IDs along the route, one per junction. */
export function stationsOf(route: readonly BillingLeg[]): StationId[] {
  const first = route[0];
  return first === undefined
    ? []
    : [first.fromStationId, ...route.map(({ toStationId }) => toStationId)];
}

/** Position of a station on the route, `-1` when absent. */
export function indexOnRoute(route: readonly BillingLeg[], stationId: StationId): number {
  return stationsOf(route).findIndex((id) => samePlace(id, stationId));
}

export function reversedRoute<T extends BillingLeg>(route: readonly T[]): T[] {
  return route
    .map((leg) => ({ ...leg, fromStationId: leg.toStationId, toStationId: leg.fromStationId }))
    .reverse();
}

export function resolvedPathOf(route: readonly LongDistanceLeg[]): ResolvedPath {
  const stationIds = stationsOf(route);
  const segmentIds = route.map(({ segmentId }) => segmentId);
  const places = stationIds.map(placeOf);
  return {
    stationIds,
    segmentIds,
    legs: route.map(({ fareKm: _fareKm, ...leg }) => leg),
    totalOperatingKm: route.some(({ operatingKm }) => operatingKm === null)
      ? null
      : operatingKmOf(route),
    operatorsInvolved: [...new Set(route.map(({ operatorId }) => operatorId))],
    usesShinkansen: route.some(({ isShinkansen }) => isShinkansen),
    usesLocalLine: route.some(({ lineClass }) => lineClass === 'local_line'),
    commonFareZoneTags: [],
    hasRepeatedStationOrSegment:
      new Set(places).size !== places.length || new Set(segmentIds).size !== segmentIds.length,
  };
}

// ---------------------------------------------------------------------------
// Loops, turnbacks and the Kanmon transfer (Article 68 (4))
// ---------------------------------------------------------------------------

const corridors: readonly ReadonlyMap<StationId, number>[] = Object.values(PARALLEL_CORRIDORS).map(
  (table) => {
    const order = new Map<StationId, number>();
    for (const id of parseStationTable(table).keys()) {
      const place = placeOf(id);
      if (!order.has(place)) {
        order.set(place, order.size);
      }
    }
    return order;
  },
);

/** Positions of the given stations on one corridor of parallel lines, if one has them all. */
function corridorPositions(stationIds: readonly StationId[]): number[] | null {
  for (const order of corridors) {
    const positions = stationIds.map((id) => order.get(placeOf(id)));
    if (positions.every((position) => position !== undefined)) {
      return positions;
    }
  }
  return null;
}

/**
 * Whether the traveller rides past the junction on the Shinkansen and comes back over the
 * parallel conventional line, or the other way round (Tokyo → Nagoya → Kanayama).
 */
function foldsBack(before: BillingLeg, after: BillingLeg): boolean {
  if (before.isShinkansen === after.isShinkansen) {
    return false;
  }
  const ends = [before.fromStationId, before.toStationId, after.toStationId];
  const positions = corridorPositions(ends);
  const [from = 0, junction = 0, to = 0] = positions ?? [];
  if (positions === null || Math.sign(from - junction) !== Math.sign(to - junction)) {
    return false;
  }
  // Tokyo–Atami: the Shinkansen and the conventional line are different lines (Article 16-2 starts
  // at Atami), so only a stretch west of Atami is ridden twice.
  const [atami = -1] = corridorPositions([RULE_STATIONS.熱海, ...ends]) ?? [];
  return Math.max(junction, Math.min(from, to)) > atami;
}

/** Corridor stations a Shinkansen leg runs past without a stop on the route. */
function passedStations({ fromStationId, toStationId, isShinkansen }: BillingLeg): StationId[] {
  if (!isShinkansen) {
    return [];
  }
  for (const order of corridors) {
    const a = order.get(placeOf(fromStationId));
    const b = order.get(placeOf(toStationId));
    if (a !== undefined && b !== undefined) {
      return [...order].flatMap(([id, position]) =>
        position > Math.min(a, b) && position < Math.max(a, b) ? [id] : [],
      );
    }
  }
  return [];
}

/**
 * Whether a Shinkansen leg runs past a station the ticket has already been to: the loop closes
 * where no leg ends, so its two tickets cannot be told apart.
 */
export function closesLoopInsideLeg(route: readonly BillingLeg[]): boolean {
  // The way inside central Tokyo is free only for a route that passes through, not for a loop that
  // starts and ends there.
  const isLoop = isClosedLoop(route);
  return cutAtLoopsAndTurnbacks(route).some((part) => {
    const visited = new Set<StationId>();
    return part.some((leg) => {
      const passed = passedStations(leg).filter((id) => isLoop || !CENTRAL_TOKYO_NETWORK.has(id));
      const isClosed = passed.some((id) => visited.has(id));
      for (const id of [placeOf(leg.fromStationId), ...passed]) {
        visited.add(id);
      }
      return isClosed;
    });
  });
}

const KANMON = {
  shimonoseki: 'sk:station:jp:ksj-008631',
  moji: ['sk:station:jp:ksj-008660', 'sk:station:jp:ksj-008652', 'sk:station:jp:ksj-008637'],
  nishiKokura: 'sk:station:jp:ksj-008679',
  yoshizuka: 'sk:station:jp:ksj-009002',
} as const satisfies Record<string, StationId | readonly StationId[]>;

/** Article 68 (4) (3): direct transfer between the two lines Shin-Shimonoseki–Hakata. */
function isKanmonTransfer(before: BillingLeg, after: BillingLeg): boolean {
  if (before.isShinkansen === after.isShinkansen) {
    return false;
  }
  const junction = before.toStationId;
  const [shinkansenEnd, conventionalEnd] = before.isShinkansen
    ? [before.fromStationId, after.toStationId]
    : [after.toStationId, before.fromStationId];
  const isAt = (name: '新下関' | '小倉' | '博多') => samePlace(junction, RULE_STATIONS[name]);
  const goesTo = (...ids: StationId[]) => ids.some((id) => samePlace(conventionalEnd, id));
  const shinkansenIsWestOf = ['小倉', '博多'].some((name) =>
    samePlace(shinkansenEnd, RULE_STATIONS[name as '小倉' | '博多']),
  );
  if (isAt('新下関')) {
    return shinkansenIsWestOf && goesTo(KANMON.shimonoseki, ...KANMON.moji);
  }
  if (isAt('小倉')) {
    return shinkansenIsWestOf
      ? goesTo(KANMON.nishiKokura)
      : goesTo(KANMON.shimonoseki, ...KANMON.moji);
  }
  return isAt('博多') && !isKyushuShinkansen(shinkansenEnd) && goesTo(KANMON.yoshizuka);
}

function isKyushuShinkansen(stationId: StationId): boolean {
  return corridorPositions([RULE_STATIONS.博多, stationId]) !== null;
}

const branchTurnbacks: readonly (readonly [StationId, StationId])[] = BRANCH_TURNBACKS.trim()
  .split('\n')
  .map((line) => {
    const [branch, turn] = parseStationTable(line).keys();
    return [branch as StationId, turn as StationId];
  });

/**
 * Removes the way from a branch station that the train passes to the next stop and back
 * (Article 160-4): Tokyo → Nagoya → Kanayama → Tajimi is counted by way of Kanayama only.
 */
export function withoutBranchTurnbacks<T extends BillingLeg>(route: readonly T[]): T[] {
  const oneWay = (legs: readonly T[]): T[] => {
    const result: T[] = [];
    for (const leg of legs) {
      const previous = result.at(-1);
      const isListed =
        previous !== undefined &&
        branchTurnbacks.some(
          ([branch, turn]) =>
            samePlace(turn, leg.fromStationId) && samePlace(branch, leg.toStationId),
        );
      if (isListed && samePlace(previous.fromStationId, leg.toStationId)) {
        result.pop();
      } else if (
        isListed &&
        previous.isShinkansen &&
        foldsBack(previous, leg) &&
        previous.operatingKm !== null &&
        leg.operatingKm !== null
      ) {
        // The two lines count as one here, so the shorter ride is the difference.
        result[result.length - 1] = {
          ...previous,
          toStationId: leg.toStationId,
          operatingKm: sumKm([previous.operatingKm, -leg.operatingKm]),
        };
      } else {
        result.push(leg);
      }
    }
    return result;
  };
  // A turnback at the very start or end is part of the ticket, so nothing changes there.
  const forward = oneWay(route);
  const both = reversedRoute(oneWay(reversedRoute(forward)));
  const [from, to] = [route[0]?.fromStationId, route.at(-1)?.toStationId];
  return from !== undefined &&
    to !== undefined &&
    both.length > 0 &&
    samePlace(both[0]?.fromStationId ?? from, from) &&
    samePlace(both.at(-1)?.toStationId ?? to, to)
    ? both
    : [...route];
}

/**
 * Splits a route where Article 68 (4) cuts it: at the station that closes a loop, at a turnback,
 * and at the direct Kanmon transfers. A route that needs no cut comes back in one piece. Inside
 * central Tokyo a route that passes through is not cut, because the way is free (Article 70).
 */
export function cutAtLoopsAndTurnbacks<T extends BillingLeg & { segmentId?: string }>(
  fullRoute: readonly T[],
): T[][] {
  const route = withoutBranchTurnbacks(fullRoute);
  const ends = [route[0]?.fromStationId, route.at(-1)?.toStationId];
  const passesTokyo = ends.every((id) => id !== undefined && !CENTRAL_TOKYO_NETWORK.has(id));
  const isFree = (id: StationId) => passesTokyo && CENTRAL_TOKYO_NETWORK.has(id);
  const parts: T[][] = [];
  let part: T[] = [];
  let visited = new Set<StationId>();
  const close = () => {
    if (part.length > 0) {
      parts.push(part);
    }
    part = [];
    visited = new Set();
  };
  for (const leg of route) {
    const previous = part.at(-1);
    if (previous !== undefined && !isFree(leg.fromStationId)) {
      const sameTrack =
        samePlace(previous.fromStationId, leg.toStationId) &&
        (previous.segmentId === leg.segmentId || leg.segmentId === undefined);
      if (sameTrack || foldsBack(previous, leg) || isKanmonTransfer(previous, leg)) {
        close();
      }
    }
    for (const id of [placeOf(leg.fromStationId), ...passedStations(leg)]) {
      visited.add(id);
    }
    part.push(leg);
    if (!isFree(leg.toStationId) && visited.has(placeOf(leg.toStationId))) {
      close();
    }
  }
  close();
  return parts;
}
