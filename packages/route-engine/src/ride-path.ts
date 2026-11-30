import type { ServicePattern, SkId, TrackGraph, TrackSegment } from '@senkiro/contracts';

type StationId = SkId<'station'>;
type LineId = SkId<'line'>;
type OperatorId = SkId<'operator'>;

export interface RideSection {
  segments: readonly TrackSegment[] | null;
  firstLine: LineId | undefined;
  lastLine: LineId | undefined;
}

export function buildRidePathIndex(trackGraph: TrackGraph) {
  const lines = new Map(trackGraph.lines.map((line) => [line.id, line]));
  const stations = new Map(trackGraph.stations.map((station) => [station.id, station]));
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

  function betweenStops(
    from: StationId,
    to: StationId,
    pattern: ServicePattern,
  ): TrackSegment[] | null {
    if (from === to) {
      return [];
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
        return null;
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
            return null;
          }
          if (!checked.has(edge.to)) {
            checked.add(edge.to);
            detour.push(edge.to);
          }
        }
      }
    }
    return path.reverse();
  }

  function sections(pattern: ServicePattern, stops: readonly StationId[]): RideSection[] {
    let patternIndex = -1;
    let previousStation: StationId | undefined;
    const result: RideSection[] = [];
    for (const station of stops) {
      const nextIndex = pattern.stopStationIds.indexOf(station, patternIndex + 1);
      if (previousStation !== undefined) {
        const mandatoryStops =
          patternIndex >= 0 && nextIndex > patternIndex
            ? pattern.stopStationIds.slice(patternIndex + 1, nextIndex)
            : [];
        const via = [...mandatoryStops, station];
        const segments: TrackSegment[] = [];
        let from = previousStation;
        let complete = true;
        for (const to of via) {
          const part = betweenStops(from, to, pattern);
          if (part === null) {
            complete = false;
            break;
          }
          segments.push(...part);
          from = to;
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
