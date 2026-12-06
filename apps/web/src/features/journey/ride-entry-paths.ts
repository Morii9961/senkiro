import type { LocalizedNames, SkId, TrackGraph, TrackSegment } from '@senkiro/contracts';
import { analyzeDirectedDraftSegments } from './manual-segment-builder.ts';

export type StationId = SkId<'station'>;
export type LineId = SkId<'line'>;
export type SegmentId = SkId<'segment'>;

export interface RideEntryPath {
  readonly segmentIds: readonly SegmentId[];
  readonly stationIds: readonly StationId[];
  readonly operatorIds: readonly SkId<'operator'>[];
  readonly through?: Parameters<typeof analyzeDirectedDraftSegments>[4];
}

export interface RideEntryPattern {
  readonly segmentIds: readonly SegmentId[];
  readonly stationIds: readonly StationId[];
  readonly stopStationIds: readonly StationId[];
  readonly validFrom: string | null;
  readonly validTo: string | null;
  readonly routeServiceId: SkId<'service'> | null;
  readonly sourceRefs: readonly string[];
  readonly through?: RideEntryPath['through'];
}

export interface RideEntryService {
  readonly id: string;
  readonly names: LocalizedNames;
  readonly lineIds: readonly LineId[];
  readonly patterns: readonly RideEntryPattern[];
}

export function pathKey(path: RideEntryPath): string {
  return path.segmentIds.join('|');
}

export function inDateRange(date: string, from: string | null, to: string | null): boolean {
  return (from === null || date >= from) && (to === null || date <= to);
}

export function findLinePaths(
  lineSegments: readonly TrackSegment[],
  origin: StationId,
  destination: StationId,
  via: StationId | null,
): readonly RideEntryPath[] {
  if (origin === destination && (!via || via === origin)) {
    return [];
  }
  const neighbors = new Map<StationId, TrackSegment[]>();
  for (const segment of lineSegments) {
    if (
      segment.fromStationId === segment.toStationId ||
      segment.provenance.dataNature === 'synthetic'
    ) {
      continue;
    }
    for (const id of [segment.fromStationId, segment.toStationId]) {
      const adjacent = neighbors.get(id) ?? [];
      adjacent.push(segment);
      neighbors.set(id, adjacent);
    }
  }
  const results: RideEntryPath[] = [];
  const stations = [origin];
  const visited = new Set(stations);
  const segments: TrackSegment[] = [];
  const usedSegments = new Set<SegmentId>();

  function walk(cursor: StationId) {
    if (cursor === destination && segments.length > 0) {
      if (via === null || visited.has(via)) {
        results.push({
          segmentIds: segments.map(({ id }) => id),
          stationIds: [...stations],
          operatorIds: [...new Set(segments.map(({ operatorId }) => operatorId))],
        });
      }
      return;
    }
    for (const segment of neighbors.get(cursor) ?? []) {
      if (usedSegments.has(segment.id)) {
        continue;
      }
      const next = segment.fromStationId === cursor ? segment.toStationId : segment.fromStationId;
      if (visited.has(next) && next !== destination) {
        continue;
      }
      const alreadyVisited = visited.has(next);
      visited.add(next);
      usedSegments.add(segment.id);
      stations.push(next);
      segments.push(segment);
      walk(next);
      segments.pop();
      stations.pop();
      usedSegments.delete(segment.id);
      if (!alreadyVisited) {
        visited.delete(next);
      }
    }
  }

  walk(origin);
  return results.sort((a, b) => a.segmentIds.length - b.segmentIds.length);
}

export function findServicePaths(
  graph: TrackGraph,
  service: RideEntryService,
  origin: StationId,
  destination: StationId,
  via: StationId | null,
): readonly { path: RideEntryPath; pattern: RideEntryPattern }[] {
  const results: { path: RideEntryPath; pattern: RideEntryPattern }[] = [];
  for (const pattern of service.patterns) {
    if (!pattern.stopStationIds.includes(origin) || !pattern.stopStationIds.includes(destination)) {
      continue;
    }
    const start = pattern.stationIds.indexOf(origin);
    if (start < 0) {
      continue;
    }
    const end = pattern.stationIds.indexOf(destination, start + 1);
    if (end < 0) {
      continue;
    }
    if (origin === destination && (!via || via === origin)) {
      continue;
    }
    const expectedStations = pattern.stationIds.slice(start, end + 1);
    if (via !== null && !expectedStations.includes(via)) {
      continue;
    }
    const first = pattern.stationIds[0];
    const last = pattern.stationIds.at(-1);
    if (!first || !last) {
      continue;
    }
    const full = analyzeDirectedDraftSegments(
      graph,
      pattern.segmentIds,
      first,
      last,
      pattern.through,
    );
    if (
      !full.ok ||
      full.analysis.stationOrder.join('|') !== pattern.stationIds.join('|') ||
      full.analysis.segments.some((segment) => segment.provenance.dataNature === 'synthetic')
    ) {
      continue;
    }

    // An explicit through handoff adds two consecutive station IDs with no intervening edge.
    const edges: SegmentId[] = [];
    let cursor = 0;
    for (const [idx, segment] of full.analysis.segments.entries()) {
      const from =
        full.analysis.segmentDirections[idx] === 'forward'
          ? segment.fromStationId
          : segment.toStationId;
      if (pattern.stationIds[cursor] !== from) {
        cursor += 1;
      }
      if (cursor >= start && cursor < end) {
        edges.push(segment.id);
      }
      cursor += 1;
    }
    const directed = analyzeDirectedDraftSegments(
      graph,
      edges,
      origin,
      destination,
      pattern.through,
    );
    if (!directed.ok || directed.analysis.stationOrder.join('|') !== expectedStations.join('|')) {
      continue;
    }
    results.push({
      pattern,
      path: {
        segmentIds: edges,
        stationIds: directed.analysis.stationOrder,
        operatorIds: [...new Set(directed.analysis.segments.map(({ operatorId }) => operatorId))],
        ...(pattern.through ? { through: pattern.through } : {}),
      },
    });
  }
  return results;
}
