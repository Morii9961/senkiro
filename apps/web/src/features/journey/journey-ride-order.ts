import type { JourneyRideInput, SkId, TrackSegment } from '@senkiro/contracts';

/** Recover display order from the stored segment IDs and directions, never from SQL row order. */
export function orderJourneyRide(
  entry: JourneyRideInput,
  track: ReadonlyMap<SkId<'segment'>, TrackSegment>,
): JourneyRideInput {
  const { ride, segments, visits } = entry;
  const byId = new Map(segments.map((segment) => [segment.segmentId, segment]));
  const ordered = ride.segmentIds.flatMap((id) => {
    const segment = byId.get(id);
    return segment ? [segment] : [];
  });
  const position = new Map<SkId<'station'>, number>([[ride.originStationId, 0]]);
  const add = (id: SkId<'station'>) => {
    if (!position.has(id)) {
      position.set(id, position.size);
    }
  };
  for (const segment of ordered) {
    const facts = track.get(segment.segmentId);
    if (!facts || segment.direction === 'unknown') {
      continue;
    }
    if (segment.direction === 'forward') {
      add(facts.fromStationId);
      add(facts.toStationId);
    } else {
      add(facts.toStationId);
      add(facts.fromStationId);
    }
  }
  const rank = ({ stationId, visitKind }: JourneyRideInput['visits'][number]) => {
    if (visitKind === 'boarded' && stationId === ride.originStationId) {
      return -1;
    }
    if (visitKind === 'alighted' && stationId === ride.destinationStationId) {
      return Number.MAX_SAFE_INTEGER;
    }
    return position.get(stationId) ?? position.size;
  };
  return {
    ...entry,
    segments: ordered,
    visits: visits.toSorted((a, b) => rank(a) - rank(b)),
  };
}
