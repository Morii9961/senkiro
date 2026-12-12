import type { TrackGraph, TrackSegment } from '@senkiro/contracts';
import { analyzeDirectedDraftSegments } from './manual-segment-builder.ts';
import type { RideEntryCandidate } from './ride-entry-candidates.ts';
import type { LineId, StationId } from './ride-entry-paths.ts';

interface TrackEdge {
  readonly to: StationId;
  readonly segment: TrackSegment;
}

interface TrackStep {
  readonly station: StationId;
  readonly line: LineId | null;
  readonly arrivedOn: TrackSegment | null;
  readonly previous: TrackStep | null;
  readonly passedVia: boolean;
}

function splitTrackSteps(graph: TrackGraph, end: TrackStep): RideEntryCandidate | null {
  const steps: TrackStep[] = [];
  for (let step: TrackStep | null = end; step; step = step.previous) {
    steps.push(step);
  }
  steps.reverse();

  const legs: RideEntryCandidate['legs'][number][] = [];
  const transfers: RideEntryCandidate['transfers'][number][] = [];
  let sections: TrackSegment[] = [];
  let line: LineId | null = null;
  let origin = steps[0]?.station;
  let destination = origin;

  function finishLeg() {
    if (!line || !origin || !destination || !sections.length) {
      return false;
    }
    const segmentIds = sections.map(({ id }) => id);
    const directed = analyzeDirectedDraftSegments(graph, segmentIds, origin, destination);
    if (!directed.ok) {
      return false;
    }
    legs.push({
      lineIds: [line],
      path: {
        segmentIds,
        stationIds: directed.analysis.stationOrder,
        operatorIds: [...new Set(sections.map(({ operatorId }) => operatorId))],
      },
    });
    sections = [];
    line = null;
    return true;
  }

  for (const step of steps.slice(1)) {
    if (!step.arrivedOn || (line && step.line !== line)) {
      if (!finishLeg() || !destination) {
        return null;
      }
      const transferTo = step.arrivedOn ? destination : step.station;
      transfers.push({ fromStationId: destination, toStationId: transferTo });
      destination = transferTo;
    }
    if (step.arrivedOn) {
      if (!line) {
        origin = destination;
      }
      line = step.line;
      sections.push(step.arrivedOn);
      destination = step.station;
    }
  }

  return finishLeg() ? { legs, transfers, minutes: null } : null;
}

/**
 * When Route has no complete ride geometry, find one minimum-transfer recording option
 * over mapped segments and explicit interchanges. A line change is a review boundary;
 * it does not supply evidence of a particular train, timetable or through service.
 */
export function findMappedTrackCandidate(
  graph: TrackGraph,
  origin: StationId,
  destination: StationId,
  via: StationId | null,
  maxTransfers: number,
): RideEntryCandidate | null {
  if (origin === destination) {
    return null;
  }
  const tracks = new Map<StationId, TrackEdge[]>();
  const walks = new Map<StationId, StationId[]>();
  const append = <T>(map: Map<StationId, T[]>, station: StationId, value: T) => {
    const row = map.get(station);
    if (row) {
      row.push(value);
    } else {
      map.set(station, [value]);
    }
  };
  for (const segment of graph.segments) {
    if (
      segment.provenance.dataNature !== 'synthetic' &&
      segment.fromStationId !== segment.toStationId
    ) {
      append(tracks, segment.fromStationId, { to: segment.toStationId, segment });
      append(tracks, segment.toStationId, { to: segment.fromStationId, segment });
    }
  }
  for (const edge of graph.interchanges) {
    if (edge.provenance.dataNature !== 'synthetic' && edge.fromStationId !== edge.toStationId) {
      append(walks, edge.fromStationId, edge.toStationId);
      append(walks, edge.toStationId, edge.fromStationId);
    }
  }

  // Process every state with fewer line changes before considering the next transfer count.
  const queues = Array.from({ length: maxTransfers + 1 }, () => [] as TrackStep[]);
  queues[0]?.push({
    station: origin,
    line: null,
    arrivedOn: null,
    previous: null,
    passedVia: via === null || via === origin,
  });
  const visited = new Set<string>();
  const lines = new Set(graph.lines.map(({ id }) => id));
  for (const [changes, queue] of queues.entries()) {
    for (const step of queue) {
      const { station, line, passedVia } = step;
      const key = `${station}|${line ?? ''}|${passedVia}`;
      if (visited.has(key)) {
        continue;
      }
      visited.add(key);
      if (station === destination && line && passedVia) {
        const candidate = splitTrackSteps(graph, step);
        if (candidate) {
          return candidate;
        }
      }
      for (const { to, segment } of tracks.get(station) ?? []) {
        for (const next of segment.railLineIds) {
          if (lines.has(next)) {
            const count = changes + Number(line !== null && line !== next);
            queues[count]?.push({
              station: to,
              line: next,
              arrivedOn: segment,
              previous: step,
              passedVia: passedVia || to === via,
            });
          }
        }
      }
      if (line) {
        for (const to of walks.get(station) ?? []) {
          queues[changes + 1]?.push({
            station: to,
            line: null,
            arrivedOn: null,
            previous: step,
            passedVia: passedVia || to === via,
          });
        }
      }
    }
  }
  return null;
}
