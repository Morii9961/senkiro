import {
  type AppRegion,
  assertServiceFrequency,
  type HubTransferProfile,
  type Interchange,
  type RouteArea,
  type ServiceFrequency,
  type ServiceGraph,
  type ServicePattern,
  type SkId,
  type StopTime,
  serviceTimeToMinutes,
  type TrackGraph,
  type Trip,
} from '@senkiro/contracts';
import { stableHash } from './hash.ts';
import { buildRidePathIndex, type RideSection } from './ride-path.ts';
import { calendarResolver } from './timetable.ts';

export interface RouteNetworkInput {
  region: AppRegion;
  trackGraph: TrackGraph;
  serviceGraph: ServiceGraph;
  areas: RouteArea[];
  hubTransferProfiles: HubTransferProfile[];
  /** Stable for a network's lifetime. Only true confirms a trip runs on the service date. */
  resolveServiceDay?: (calendarId: string, date: string) => boolean | null;
}

type Run =
  | { kind: 'frequency'; pattern: number; frequency: ServiceFrequency }
  | { kind: 'timetable'; pattern: number; trip: Trip };

interface IndexedStop {
  station: number;
  arrival: number | null;
  departure: number | null;
  arrivalTime: string | null;
  departureTime: string | null;
  sequence: number;
}

export interface RouteNetwork {
  readonly region: AppRegion;
  readonly networkVersion: string;
  readonly trackGraph: TrackGraph;
  readonly stationIndex: ReadonlyMap<SkId<'station'>, number>;
  readonly areas: ReadonlyMap<SkId<'area'>, RouteArea>;
  readonly complexes: ReadonlyMap<SkId<'complex'>, TrackGraph['complexes'][number]>;
  readonly patterns: readonly ServicePattern[];
  readonly linesById: ReadonlyMap<SkId<'line'>, TrackGraph['lines'][number]>;
  readonly throughServices: ReadonlyMap<SkId<'through'>, ServiceGraph['throughServices'][number]>;
  readonly hubProfileIndex: ReadonlyMap<string, HubTransferProfile>;
  readonly resolveServiceDay: RouteNetworkInput['resolveServiceDay'];
  readonly runs: readonly Run[];
  readonly rideSections: readonly (RideSection | undefined)[];
  readonly segmentLine: ReturnType<typeof buildRidePathIndex>['segmentLine'];
  /** Station → stop positions, including multiple occurrences at the same station. */
  readonly stationOffsets: Int32Array;
  readonly stationStops: Int32Array;
  /** Run → stops. Stop index is shared by each of the following columns. */
  readonly runOffsets: Int32Array;
  readonly stopStations: Int32Array;
  readonly stopRuns: Int32Array;
  readonly stopSequences: Int32Array;
  readonly arrivals: Float64Array;
  readonly departures: Float64Array;
  readonly arrivalTimes: readonly (string | null)[];
  readonly departureTimes: readonly (string | null)[];
  /** Station → bidirectional interchange edges. */
  readonly transferOffsets: Int32Array;
  readonly transferTargets: Int32Array;
  readonly transferInterchanges: Int32Array;
}

function offsets(rows: readonly unknown[][]): Int32Array {
  const positions = new Int32Array(rows.length + 1);
  let count = 0;
  for (const [index, row] of rows.entries()) {
    count += row.length;
    positions[index + 1] = count;
  }
  return positions;
}

function exactMinutes(time: string | null): number | null {
  const minutes = time === null ? null : serviceTimeToMinutes(time);
  return minutes === null ? null : minutes + Number(time?.slice(6) || 0) / 60;
}

export function buildRouteNetwork(input: RouteNetworkInput): RouteNetwork {
  const { region, trackGraph, serviceGraph, areas, hubTransferProfiles, resolveServiceDay } = input;
  const stationIndex = new Map(trackGraph.stations.map(({ id }, index) => [id, index]));
  const complexes = new Map(trackGraph.complexes.map((complex) => [complex.id, complex]));
  const throughServices = new Map(
    serviceGraph.throughServices.map((through) => [through.id, through]),
  );
  const ridePathIndex = buildRidePathIndex(trackGraph, complexes, throughServices);
  const patterns = serviceGraph.servicePatterns;
  const patternIndex = new Map(patterns.map(({ id }, index) => [id, index]));
  const runs: Run[] = [];
  const runStops: IndexedStop[][] = [];
  const runSections: (RideSection | undefined)[][] = [];
  const stationRows = trackGraph.stations.map((): number[] => []);
  const transferRows = trackGraph.stations.map((): { to: number; interchange: number }[] => []);

  function resolveRunSections(
    definition: ServicePattern | undefined,
    stops: readonly IndexedStop[],
  ): RideSection[] | null {
    if (definition === undefined || stops.length === 0) {
      return null;
    }
    const stationIds = stops.flatMap(({ station }) => {
      const id = trackGraph.stations[station]?.id;
      return id === undefined ? [] : [id];
    });
    return ridePathIndex.sections(definition, stationIds);
  }

  for (const frequency of serviceGraph.frequencies ?? []) {
    const pattern = patternIndex.get(frequency.servicePatternId);
    const definition = pattern === undefined ? undefined : patterns[pattern];
    if (pattern === undefined || definition === undefined) {
      continue;
    }
    assertServiceFrequency(frequency, definition);
    const stops: IndexedStop[] = [];
    for (const [sequence, stop] of frequency.stopOffsets.entries()) {
      const station = stationIndex.get(stop.stationId);
      if (
        station !== undefined &&
        (stop.arrivalOffsetMinutes !== null || stop.departureOffsetMinutes !== null)
      ) {
        stops.push({
          station,
          arrival: stop.arrivalOffsetMinutes,
          departure: stop.departureOffsetMinutes,
          arrivalTime: null,
          departureTime: null,
          sequence,
        });
      }
    }
    const sections = resolveRunSections(definition, stops);
    if (sections !== null) {
      runs.push({ kind: 'frequency', pattern, frequency });
      runStops.push(stops);
      runSections.push([undefined, ...sections]);
    }
  }

  const byTrip = new Map<SkId<'trip'>, StopTime[]>();
  for (const stop of serviceGraph.stopTimes) {
    const stops = byTrip.get(stop.tripId) ?? [];
    stops.push(stop);
    byTrip.set(stop.tripId, stops);
  }
  for (const trip of serviceGraph.trips) {
    const pattern = patternIndex.get(trip.servicePatternId);
    const definition = pattern === undefined ? undefined : patterns[pattern];
    const tripStops = byTrip.get(trip.id);
    if (
      trip.schedulePrecision !== 'timetable' ||
      pattern === undefined ||
      definition === undefined ||
      tripStops === undefined
    ) {
      continue;
    }
    tripStops.sort((a, b) => a.sequence - b.sequence);
    const stops: IndexedStop[] = [];
    for (const [sequence, stop] of tripStops.entries()) {
      const station = stationIndex.get(stop.stationId);
      const arrival = exactMinutes(stop.arrivalTime);
      const departure = exactMinutes(stop.departureTime);
      if (station !== undefined && (arrival !== null || departure !== null)) {
        stops.push({
          station,
          arrival,
          departure,
          arrivalTime: stop.arrivalTime,
          departureTime: stop.departureTime,
          sequence,
        });
      }
    }
    const sections = resolveRunSections(definition, stops);
    if (sections !== null) {
      runs.push({ kind: 'timetable', pattern, trip });
      runStops.push(stops);
      runSections.push([undefined, ...sections]);
    }
  }

  const runOffsets = offsets(runStops);
  const flatStops = runStops.flat();
  const stopRuns = new Int32Array(flatStops.length);
  let stopPosition = 0;
  for (const [run, stops] of runStops.entries()) {
    for (const stop of stops) {
      stationRows[stop.station]?.push(stopPosition);
      stopRuns[stopPosition++] = run;
    }
  }

  for (const [interchange, edge] of trackGraph.interchanges.entries()) {
    const from = stationIndex.get(edge.fromStationId);
    const to = stationIndex.get(edge.toStationId);
    if (from !== undefined && to !== undefined && from !== to) {
      transferRows[from]?.push({ to, interchange });
      transferRows[to]?.push({ to: from, interchange });
    }
  }
  const transfers = transferRows.flat();
  const rideSections = runSections.flat();

  return {
    region,
    // The data is serializable. A caller's local function has no serializable behavior to hash.
    networkVersion: stableHash({ region, trackGraph, serviceGraph, areas, hubTransferProfiles }),
    trackGraph,
    stationIndex,
    areas: new Map(areas.map((area) => [area.id, area])),
    complexes,
    patterns,
    linesById: new Map(trackGraph.lines.map((line) => [line.id, line])),
    throughServices,
    hubProfileIndex: new Map(
      hubTransferProfiles.map((profile) => [
        hubProfileKey(
          profile.fromStationId,
          profile.fromLineId,
          profile.toStationId,
          profile.toLineId,
        ),
        profile,
      ]),
    ),
    resolveServiceDay: resolveServiceDay ?? calendarResolver(serviceGraph.calendars ?? []),
    runs,
    rideSections,
    segmentLine: ridePathIndex.segmentLine,
    stationOffsets: offsets(stationRows),
    stationStops: Int32Array.from(stationRows.flat()),
    runOffsets,
    stopStations: Int32Array.from(flatStops, (stop) => stop.station),
    stopRuns,
    stopSequences: Int32Array.from(flatStops, (stop) => stop.sequence),
    arrivals: Float64Array.from(flatStops, (stop) => stop.arrival ?? Number.NaN),
    departures: Float64Array.from(flatStops, (stop) => stop.departure ?? Number.NaN),
    arrivalTimes: flatStops.map((stop) => stop.arrivalTime),
    departureTimes: flatStops.map((stop) => stop.departureTime),
    transferOffsets: offsets(transferRows),
    transferTargets: Int32Array.from(transfers, (edge) => edge.to),
    transferInterchanges: Int32Array.from(transfers, (edge) => edge.interchange),
  };
}

export function hubProfileKey(
  fromStation: SkId<'station'>,
  fromLine: SkId<'line'>,
  toStation: SkId<'station'>,
  toLine: SkId<'line'>,
): string {
  return [fromStation, fromLine, toStation, toLine].join('/');
}

export function indexedInterchange(network: RouteNetwork, edge: number): Interchange | undefined {
  const index = network.transferInterchanges[edge];
  return index === undefined ? undefined : network.trackGraph.interchanges[index];
}
