import {
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTicket,
  makeLocalizedNames,
  type RideRecord,
  type RideSyncFacts,
  type SkId,
  type SyncedEntityType,
  type SyncOpLogEntry,
} from '@senkiro/contracts';

export const START = Date.parse('2026-06-01T00:00:00Z');

export const rideId = (slug: string): SkId<'ride'> => `sk:ride:jp:${slug}`;
export const ticketId = (slug: string): SkId<'ticket'> => `sk:ticket:jp:${slug}`;

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

export function rideFacts(
  id: SkId<'ride'>,
  ride: Partial<RideRecord> = {},
  { municipality = null as string | null, dataNature = 'unknown' } = {},
): Mutable<RideSyncFacts> {
  const travelDate = ride.travelDate ?? '2026-05-01';
  const municipalityCode = municipality === null ? null : '27100';
  return {
    ride: {
      id,
      externalIds: {},
      names: makeLocalizedNames(),
      provenance: {
        sourceIds: ['sk:source:jp:test-fixture'],
        dataNature: dataNature as RideRecord['provenance']['dataNature'],
        lastVerifiedAt: null,
      },
      validFrom: null,
      validTo: null,
      travelDate,
      originStationId: 'sk:station:jp:test-a',
      destinationStationId: 'sk:station:jp:test-b',
      segmentIds: ['sk:segment:jp:test-ab'],
      lineId: null,
      vehicleSeriesId: null,
      trainNumber: null,
      farePaidYen: null,
      notes: null,
      createdAt: '2026-05-01T00:00:00.000Z',
      updatedAt: '2026-05-01T00:00:00.000Z',
      ...ride,
    },
    segments: [
      { rideId: id, segmentId: 'sk:segment:jp:test-ab', direction: 'forward', operatingKm: 1.5 },
    ],
    visits: [
      { rideId: id, stationId: 'sk:station:jp:test-a', visitKind: 'boarded', municipalityCode },
      {
        rideId: id,
        stationId: 'sk:station:jp:test-b',
        visitKind: 'alighted',
        municipalityCode: null,
      },
    ],
    municipalityVisits:
      municipalityCode === null
        ? []
        : [
            {
              municipalityCode,
              names: makeLocalizedNames({ ja: municipality }),
              prefectureCode: '27',
              firstVisitedAt: travelDate,
              triggeredByRideId: id,
            },
          ],
  };
}

export function ticket(id: SkId<'ticket'>, ride: SkId<'ride'> | null): CommemorativeTicket {
  return {
    id,
    externalIds: {},
    names: makeLocalizedNames(),
    provenance: { sourceIds: [], dataNature: 'unknown', lastVerifiedAt: null },
    validFrom: null,
    validTo: null,
    rideId: ride,
    templateId: 'jnr-seiji',
    displayOrigin: makeLocalizedNames({ ja: '大阪' }),
    displayDestination: makeLocalizedNames({ ja: '京都' }),
    travelDate: '2026-05-01',
    seatClassLabel: null,
    fareProductKind: null,
    face: null,
    partSet: null,
    nonValidWatermark: COMMEMORATIVE_WATERMARK,
    allowsBarcode: false,
  };
}

/** A log entry `tick` seconds after {@link START}; a `null` payload is a deletion. */
export function syncOp(
  tick: number,
  entityType: SyncedEntityType,
  entityId: string,
  payload: unknown,
  { nodeId = 'node_a', counter = 0, syncedAt = null as string | null } = {},
): SyncOpLogEntry {
  const op = payload === null ? 'delete' : 'upsert';
  const time = START + tick * 1000;
  const hlc = `${time}-${counter}-${nodeId}`;
  return {
    opId: `${op}:${hlc}`,
    hlc,
    entityType,
    entityId,
    op,
    payloadJson: payload === null ? null : JSON.stringify(payload),
    syncedAt,
    createdAt: new Date(time).toISOString(),
  };
}
