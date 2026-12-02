import { makeLocalizedNames, type RideRecord, type RouteItinerary } from '@senkiro/contracts';
import { rideLegs } from './route-query.ts';

/** The record ID and audit timestamps are assigned when a passenger saves the ride. */
export type RideDraft = Omit<RideRecord, 'id' | 'createdAt' | 'updatedAt'>;

export function itineraryToRideDrafts(
  itinerary: RouteItinerary,
  travelDate: string,
): { drafts: RideDraft[]; skipped: { legId: string; reason: 'missing-segments' }[] } {
  const rides = rideLegs(itinerary);
  const farePaidYen =
    rides.length === 1 && itinerary.fare?.status === 'OK' ? itinerary.fare.totalAmountYen : null;
  const drafts: RideDraft[] = [];
  const skipped: { legId: string; reason: 'missing-segments' }[] = [];
  for (const leg of rides) {
    if (leg.segmentIds.length === 0) {
      skipped.push({ legId: leg.id, reason: 'missing-segments' });
      continue;
    }
    drafts.push({
      travelDate,
      originStationId: leg.boardStationId,
      destinationStationId: leg.alightStationId,
      segmentIds: [...leg.segmentIds],
      lineId: leg.railLineIds[0] ?? null,
      vehicleSeriesId: null,
      trainNumber: leg.trainNumber,
      farePaidYen,
      notes: null,
      externalIds: {},
      names: makeLocalizedNames(),
      provenance: { ...leg.provenance, sourceIds: [...leg.provenance.sourceIds] },
      validFrom: null,
      validTo: null,
    });
  }
  return { drafts, skipped };
}
