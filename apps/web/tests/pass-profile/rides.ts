import type { JourneyRideInput, SkId } from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { buildManualRideLeg, listLineOrderedSegments } from '../../src/features/journey/index.ts';

const LINE = 'sk:line:kansai:jr-west-kyoto' as SkId<'line'>;

/** A ride over the first segment of the JR Kyoto line. */
export function testRide(name: string): JourneyRideInput {
  const [segment] = listLineOrderedSegments(kansaiTrackGraph, LINE);
  const built = buildManualRideLeg({
    graph: kansaiTrackGraph,
    rideId: `sk:ride:kansai:${name}`,
    travelDate: '2026-12-03',
    selectedSegmentIds: segment ? [segment.id] : [],
    direction: 'forward',
    primaryLineId: LINE,
    vehicleSeriesId: null,
    farePaidYen: null,
  });
  if (!built.ok) {
    throw new Error('The test ride is invalid.');
  }
  return built.input;
}
