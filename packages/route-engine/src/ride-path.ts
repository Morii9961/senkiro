import type {
  ServicePattern,
  SkId,
  StationComplex,
  ThroughService,
  TrackGraph,
  TrackSegment,
} from '@senkiro/contracts';

type StationId = SkId<'station'>;
type LineId = SkId<'line'>;
type OperatorId = SkId<'operator'>;

export interface RideSection {
  segments: readonly TrackSegment[] | null;
  firstLine: LineId | undefined;
  lastLine: LineId | undefined;
  boundaryHandoff: boolean;
  hasTrack: boolean;
}

type StopPath =
  | { kind: 'unique'; segments: TrackSegment[] }
  | { kind: 'ambiguous' }
  | { kind: 'disconnected' };

type PatternStep =
  | { kind: 'unique'; segments: TrackSegment[] }
  | { kind: 'ambiguous' }
  | { kind: 'handoff' };

export function buildRidePathIndex(
  trackGraph: TrackGraph,
  complexes: ReadonlyMap<SkId<'complex'>, StationComplex>,
  throughServices: ReadonlyMap<SkId<'through'>, ThroughService>,
) {
  const lines = new Map(trackGraph.lines.map((line) => [line.id, line]));
  const stations = new Map(trackGraph.stations.map((station) => [station.id, station]));
  const patternStepCache = new Map<SkId<'service'>, PatternStep[] | null>();
  const adjacency = new Map<StationId, { to: StationId; segment: TrackSegment }[]>();
  for (const segment of trackGraph.segments) {
    for (const [from, to] of [
      [segment.fromStationId, segment.toStationId],
      [segment.toStationId, segment.fromStationId],
    ] as const) {
      const edges = adjacency.get(from) ?? [];
      edges.push({ to, segment });
      adjacency.set(from, edges);
    }
  }

  function segmentLine(segment: TrackSegment, pattern: ServicePattern): LineId | undefined {
    return (
      pattern.railLineIds.find(
        (id) =>
          segment.railLineIds.includes(id) && lines.get(id)?.operatorId === segment.operatorId,
      ) ?? pattern.railLineIds.find((id) => segment.railLineIds.includes(id))
    );
  }

  function endpointLine(stationId: StationId, pattern: ServicePattern): LineId | undefined {
    const station = stations.get(stationId);
    const matches = pattern.railLineIds.filter(
      (id) => station?.railLineIds.includes(id) || lines.get(id)?.stationIds.includes(stationId),
    );
    return matches.length === 1
      ? matches[0]
      : pattern.railLineIds.length === 1
        ? pattern.railLineIds[0]
        : undefined;
  }

  function betweenStops(from: StationId, to: StationId, pattern: ServicePattern): StopPath {
    if (from === to) {
      return { kind: 'unique', segments: [] };
    }
    const onPattern = (segment: TrackSegment) =>
      segment.railLineIds.some((id) => pattern.railLineIds.includes(id));
    const queue = [from];
    const seen = new Set(queue);
    const previous = new Map<StationId, { from: StationId; segment: TrackSegment }>();
    for (const station of queue) {
      if (station === to) {
        break;
      }
      for (const edge of adjacency.get(station) ?? []) {
        if (!seen.has(edge.to) && onPattern(edge.segment)) {
          seen.add(edge.to);
          previous.set(edge.to, { from: station, segment: edge.segment });
          queue.push(edge.to);
        }
      }
    }
    const path: TrackSegment[] = [];
    const stationsOnPath = new Set([to]);
    let station = to;
    while (station !== from) {
      const edge = previous.get(station);
      if (edge === undefined) {
        return { kind: 'disconnected' };
      }
      path.push(edge.segment);
      station = edge.from;
      stationsOnPath.add(station);
    }
    // A detour through other segments between two path stations means the track
    // graph alone cannot establish which segment chain the train actually takes.
    const segmentsOnPath = new Set(path);
    const checked = new Set<StationId>();
    for (const root of stationsOnPath) {
      const detour = [root];
      checked.add(root);
      for (const station of detour) {
        for (const edge of adjacency.get(station) ?? []) {
          if (segmentsOnPath.has(edge.segment) || !onPattern(edge.segment)) {
            continue;
          }
          if (edge.to !== root && stationsOnPath.has(edge.to)) {
            return { kind: 'ambiguous' };
          }
          if (!checked.has(edge.to)) {
            checked.add(edge.to);
            detour.push(edge.to);
          }
        }
      }
    }
    return { kind: 'unique', segments: path.reverse() };
  }

  function isBoundaryHandoff(from: StationId, to: StationId, pattern: ServicePattern): boolean {
    if (pattern.throughServiceId === null) {
      return false;
    }
    const through = throughServices.get(pattern.throughServiceId);
    if (
      through === undefined ||
      (through.boundaryStationId !== from && through.boundaryStationId !== to)
    ) {
      return false;
    }
    const fromStation = stations.get(from);
    const toStation = stations.get(to);
    if (
      fromStation === undefined ||
      toStation === undefined ||
      fromStation.operatorId === toStation.operatorId ||
      !through.operatorIds.includes(fromStation.operatorId) ||
      !through.operatorIds.includes(toStation.operatorId)
    ) {
      return false;
    }
    const complexId = fromStation.stationComplexId;
    if (complexId === null || toStation.stationComplexId !== complexId) {
      return false;
    }
    const complex = complexes.get(complexId);
    return complex?.stationIds.includes(from) === true && complex.stationIds.includes(to);
  }

  function resolvePatternSteps(pattern: ServicePattern): PatternStep[] | null {
    const cached = patternStepCache.get(pattern.id);
    if (cached !== undefined) {
      return cached;
    }
    const steps: PatternStep[] = [];
    for (let index = 0; index + 1 < pattern.stopStationIds.length; index++) {
      const from = pattern.stopStationIds[index];
      const to = pattern.stopStationIds[index + 1];
      if (from === undefined || to === undefined) {
        continue;
      }
      const path = betweenStops(from, to, pattern);
      if (path.kind === 'disconnected') {
        if (!isBoundaryHandoff(from, to, pattern)) {
          patternStepCache.set(pattern.id, null);
          return null;
        }
        steps.push({ kind: 'handoff' });
      } else {
        steps.push(path);
      }
    }
    patternStepCache.set(pattern.id, steps);
    return steps;
  }

  function sections(pattern: ServicePattern, stops: readonly StationId[]): RideSection[] | null {
    const patternSteps = resolvePatternSteps(pattern);
    if (patternSteps === null) {
      return null;
    }
    let patternIndex = -1;
    let previousStation: StationId | undefined;
    const result: RideSection[] = [];
    for (const station of stops) {
      const nextIndex = pattern.stopStationIds.indexOf(station, patternIndex + 1);
      if (previousStation !== undefined) {
        let stepsToApply: PatternStep[];
        if (patternIndex >= 0 && nextIndex > patternIndex) {
          stepsToApply = patternSteps.slice(patternIndex, nextIndex);
        } else {
          const fallback = betweenStops(previousStation, station, pattern);
          if (fallback.kind === 'disconnected') {
            if (!isBoundaryHandoff(previousStation, station, pattern)) {
              return null;
            }
            stepsToApply = [{ kind: 'handoff' }];
          } else {
            stepsToApply = [fallback];
          }
        }
        const segments: TrackSegment[] = [];
        let complete = true;
        let boundaryHandoff = false;
        let hasTrack = false;
        for (const step of stepsToApply) {
          if (step.kind === 'handoff') {
            boundaryHandoff = true;
          } else if (step.kind === 'ambiguous') {
            complete = false;
            hasTrack = true;
          } else {
            if (complete) {
              segments.push(...step.segments);
            }
            if (step.segments.length > 0) {
              hasTrack = true;
            }
          }
        }
        const first = segments[0];
        const last = complete ? segments.at(-1) : undefined;
        result.push({
          segments: complete ? segments : null,
          firstLine:
            first === undefined
              ? endpointLine(previousStation, pattern)
              : segmentLine(first, pattern),
          lastLine:
            last === undefined ? endpointLine(station, pattern) : segmentLine(last, pattern),
          boundaryHandoff,
          hasTrack,
        });
      }
      patternIndex = nextIndex;
      previousStation = station;
    }
    return result;
  }

  return { sections, segmentLine };
}

export interface RideTrack {
  segmentIds: SkId<'segment'>[];
  railLineIds: LineId[];
  operatorIds: OperatorId[];
  usesShinkansen: boolean;
}
