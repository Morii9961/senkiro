import {
  assertValidCommemorativeTicket,
  type CommemorativeTicket,
  type CommemorativeTicketDraft,
  type DataNature,
  type Provenance,
  parseSkId,
  type RideRecord,
  type RideSegment,
  VISIT_KINDS,
  type VisitedStation,
} from '@senkiro/contracts';

const DATA_NATURES = [
  'official',
  'licensed-third-party',
  'derived',
  'manual-verified',
  'synthetic',
  'unknown',
] as const satisfies readonly DataNature[];

export const ELIGIBLE_RIDE_SQL = `json_extract(provenance, '$.dataNature') IN (${DATA_NATURES.filter(
  (nature) => nature !== 'synthetic',
)
  .map((nature) => `'${nature}'`)
  .join(', ')})`;

export function validateProvenance(value: Provenance): void {
  if (
    !value ||
    !DATA_NATURES.includes(value.dataNature) ||
    !Array.isArray(value.sourceIds) ||
    value.sourceIds.some((id) => typeof id !== 'string') ||
    (value.lastVerifiedAt !== null && typeof value.lastVerifiedAt !== 'string')
  ) {
    throw new Error('Invalid journey provenance.');
  }
}

export function validateRide(
  ride: RideRecord,
  segments: readonly RideSegment[],
  visits: readonly VisitedStation[],
): void {
  parseSkId(ride.id, 'ride');
  validateProvenance(ride.provenance);
  parseSkId(ride.originStationId, 'station');
  parseSkId(ride.destinationStationId, 'station');
  if (ride.lineId !== null) {
    parseSkId(ride.lineId, 'line');
  }
  if (ride.vehicleSeriesId !== null) {
    parseSkId(ride.vehicleSeriesId, 'vehicle');
  }
  const day = new Date(`${ride.travelDate}T00:00:00Z`);
  if (Number.isNaN(day.valueOf()) || day.toISOString().slice(0, 10) !== ride.travelDate) {
    throw new Error('travelDate must be a valid YYYY-MM-DD calendar date.');
  }
  if (
    ride.farePaidYen !== null &&
    (!Number.isSafeInteger(ride.farePaidYen) || ride.farePaidYen < 0)
  ) {
    throw new Error('farePaidYen must be a non-negative whole-yen amount or null.');
  }
  const expected = new Set(ride.segmentIds);
  const covered = new Set(segments.map(({ segmentId }) => segmentId));
  if (
    expected.size !== covered.size ||
    segments.some(({ rideId, segmentId }) => rideId !== ride.id || !expected.has(segmentId))
  ) {
    throw new Error('Ride segments must belong to this ride and match its segment IDs.');
  }
  for (const segment of segments) {
    parseSkId(segment.segmentId, 'segment');
    if (!['forward', 'reverse', 'unknown'].includes(segment.direction)) {
      throw new Error('Invalid ride segment direction.');
    }
    if (
      segment.operatingKm !== null &&
      (!Number.isFinite(segment.operatingKm) || segment.operatingKm < 0)
    ) {
      throw new Error('operatingKm must be a non-negative finite distance or null.');
    }
  }
  for (const visit of visits) {
    parseSkId(visit.stationId, 'station');
    if (visit.rideId !== ride.id || !VISIT_KINDS.includes(visit.visitKind)) {
      throw new Error('The station visit must belong to this ride and use a valid visit kind.');
    }
  }
}

export function validateTicket(ticket: CommemorativeTicketDraft): CommemorativeTicket {
  assertValidCommemorativeTicket(ticket);
  validateProvenance(ticket.provenance);
  if (ticket.rideId !== null) {
    parseSkId(ticket.rideId, 'ride');
  }
  return ticket;
}
