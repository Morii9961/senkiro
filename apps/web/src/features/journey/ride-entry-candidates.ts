import type { RouteItinerary, RouteTransferLeg, TrackGraph } from '@senkiro/contracts';
import type { AtlasIndex } from '../atlas/atlas-index.ts';
import { analyzeDirectedDraftSegments } from './manual-segment-builder.ts';
import {
  findLinePaths,
  findServicePaths,
  inDateRange,
  type LineId,
  pathKey,
  type RideEntryPath,
  type RideEntryService,
  type StationId,
} from './ride-entry-paths.ts';

export interface RideEntryStageLeg {
  readonly lineIds: readonly LineId[];
  readonly path: RideEntryPath;
}

type Transfer = Pick<RouteTransferLeg, 'fromStationId' | 'toStationId'>;

export interface RideEntryCandidate {
  readonly legs: readonly RideEntryStageLeg[];
  readonly transfers: readonly Transfer[];
  readonly minutes: number | null;
}

export function legKey({ lineIds, path }: RideEntryStageLeg) {
  return `${lineIds.join(',')}:${pathKey(path)}`;
}

export function candidateKey({ legs, transfers }: RideEntryCandidate) {
  return [
    legs.map(legKey).join('>'),
    transfers.map(({ fromStationId, toStationId }) => `${fromStationId}>${toStationId}`).join('|'),
  ].join('/');
}

function directLegs(
  index: AtlasIndex,
  services: readonly RideEntryService[],
  origin: StationId,
  destination: StationId,
  via: StationId | null,
  date: string,
): RideEntryStageLeg[] {
  const lines = new Set((index.linesByStation.get(destination) ?? []).map(({ id }) => id));
  const legs = (index.linesByStation.get(origin) ?? []).flatMap(({ id }) =>
    lines.has(id)
      ? findLinePaths(index.segmentsByLine.get(id) ?? [], origin, destination, via).map((path) => ({
          lineIds: [id],
          path,
        }))
      : [],
  );

  // A documented through service may be continuous even when neither line spans the endpoints.
  for (const service of services) {
    for (const { path, pattern } of findServicePaths(
      index.bundle.trackGraph,
      service,
      origin,
      destination,
      via,
    )) {
      if (path.through && inDateRange(date, pattern.validFrom, pattern.validTo)) {
        legs.push({ lineIds: [...service.lineIds], path });
      }
    }
  }
  return legs;
}

export function splitRouteCandidate(
  graph: TrackGraph,
  itinerary: RouteItinerary,
  origin: StationId,
  destination: StationId,
  via: StationId | null,
): RideEntryCandidate | null {
  if (
    itinerary.originStationId !== origin ||
    itinerary.destinationStationId !== destination ||
    itinerary.provenance.dataNature === 'synthetic'
  ) {
    return null;
  }
  const legs: RideEntryStageLeg[] = [];
  const transfers: Transfer[] = [];
  let station = origin;
  let next: 'ride' | 'transfer' = 'ride';
  for (const leg of itinerary.legs) {
    if (leg.kind !== next) {
      return null;
    }
    if (leg.kind === 'transfer') {
      if (leg.fromStationId !== station) {
        return null;
      }
      transfers.push({ fromStationId: leg.fromStationId, toStationId: leg.toStationId });
      station = leg.toStationId;
      next = 'ride';
      continue;
    }
    if (leg.boardStationId !== station || leg.provenance.dataNature === 'synthetic') {
      return null;
    }
    const through = leg.throughServiceId ? leg : undefined;
    const directed = analyzeDirectedDraftSegments(
      graph,
      leg.segmentIds,
      leg.boardStationId,
      leg.alightStationId,
      through,
    );
    if (
      !directed.ok ||
      directed.analysis.segments.some(({ provenance }) => provenance.dataNature === 'synthetic')
    ) {
      return null;
    }
    const lineIds = leg.railLineIds.filter((id) => directed.analysis.lineIds.includes(id));
    legs.push({
      lineIds: lineIds.length ? lineIds : directed.analysis.lineIds,
      path: {
        stationIds: directed.analysis.stationOrder,
        segmentIds: leg.segmentIds,
        operatorIds: leg.operatorIds,
        ...(through ? { through } : {}),
      },
    });
    station = leg.alightStationId;
    next = 'transfer';
  }
  if (
    station !== destination ||
    next !== 'transfer' ||
    (via !== null && !legs.some(({ path }) => path.stationIds.includes(via)))
  ) {
    return null;
  }
  return {
    legs,
    transfers,
    minutes: itinerary.duration.expectedMinutes ?? itinerary.duration.minMinutes,
  };
}

export function findRideEntryCandidates(
  index: AtlasIndex,
  services: readonly RideEntryService[],
  itineraries: readonly RouteItinerary[],
  origin: StationId,
  destination: StationId,
  via: StationId | null,
  date: string,
  preferredLine: LineId | null,
): RideEntryCandidate[] {
  if (origin === destination && (!via || via === origin)) {
    return [];
  }
  const candidates = [
    ...itineraries.flatMap((itinerary) => {
      const candidate = splitRouteCandidate(
        index.bundle.trackGraph,
        itinerary,
        origin,
        destination,
        via,
      );
      return candidate ? [candidate] : [];
    }),
    ...directLegs(index, services, origin, destination, via, date).map((leg) => ({
      legs: [leg],
      transfers: [],
      minutes: null,
    })),
  ];
  const preferred = (candidate: RideEntryCandidate) =>
    candidate.legs.some(({ lineIds }) => preferredLine !== null && lineIds.includes(preferredLine));
  const segmentCount = (candidate: RideEntryCandidate) =>
    candidate.legs.reduce((count, { path }) => count + path.segmentIds.length, 0);
  const seen = new Set<string>();
  return candidates
    .sort(
      (a, b) =>
        a.transfers.length - b.transfers.length ||
        Number(preferred(b)) - Number(preferred(a)) ||
        (a.minutes ?? Infinity) - (b.minutes ?? Infinity) ||
        segmentCount(a) - segmentCount(b),
    )
    .filter((candidate) => {
      // Retain distinct clockwise/counter-clockwise paths on the same direct line.
      const key = candidate.transfers.length
        ? candidate.legs.map(({ lineIds }) => lineIds.join(',')).join('>')
        : candidateKey(candidate);
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
}

export function rideEntryLegChoices(
  index: AtlasIndex,
  services: readonly RideEntryService[],
  candidates: readonly RideEntryCandidate[],
  current: RideEntryStageLeg,
  date: string,
  via: StationId | null,
): RideEntryStageLeg[] {
  const origin = current.path.stationIds[0];
  const destination = current.path.stationIds.at(-1);
  if (!origin || !destination) {
    return [current];
  }
  const requiredVia = via !== null && current.path.stationIds.includes(via) ? via : null;
  const sameEndpoints = ({ path }: RideEntryStageLeg) =>
    path.stationIds[0] === origin &&
    path.stationIds.at(-1) === destination &&
    (requiredVia === null || path.stationIds.includes(requiredVia));
  const choices = [
    current,
    ...candidates.flatMap(({ legs }) => legs.filter(sameEndpoints)),
    ...directLegs(index, services, origin, destination, requiredVia, date),
  ];
  const seen = new Set<string>();
  return choices.filter((choice) => {
    const key = legKey(choice);
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

export function reverseRideEntry(
  graph: TrackGraph,
  services: readonly RideEntryService[],
  legs: readonly RideEntryStageLeg[],
): RideEntryStageLeg[] | null {
  const reversed: RideEntryStageLeg[] = [];
  for (const { lineIds, path } of [...legs].reverse()) {
    const stationIds = [...path.stationIds].reverse();
    const segmentIds = [...path.segmentIds].reverse();
    if (!path.through) {
      reversed.push({
        lineIds,
        path: { stationIds, segmentIds, operatorIds: [...path.operatorIds].reverse() },
      });
      continue;
    }
    const origin = stationIds[0];
    const destination = stationIds.at(-1);
    if (!origin || !destination) {
      return null;
    }
    // A through handoff has its own direction evidence.
    const match = services
      .flatMap((service) => findServicePaths(graph, service, origin, destination, null))
      .find(
        ({ path: candidate }) =>
          pathKey(candidate) === segmentIds.join('|') &&
          candidate.stationIds.join('|') === stationIds.join('|'),
      );
    if (!match) {
      return null;
    }
    reversed.push({ lineIds: [...lineIds].reverse(), path: match.path });
  }
  return reversed;
}
