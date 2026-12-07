import {
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTicket,
  type DataNature,
  type JourneyRideInput,
  type LocalizedNames,
  type RideRecord,
  type SkId,
} from '@senkiro/contracts';

export const date = '2026-11-15';
export const now = () => Date.parse('2026-11-28T00:00:00Z');
export const names: LocalizedNames = {
  ja: '駅「長い駅名」駅前中央乗り換え口',
  ja_kana: 'ながいえきめい',
  en: 'Station, "Central"',
  zh: '车站\r\n中央入口',
};
export const station = (slug: string): SkId<'station'> => `sk:station:testville:${slug}`;
export const segment = (slug: string): SkId<'segment'> => `sk:segment:testville:${slug}`;
export const vehicle = (slug: string): SkId<'vehicle'> => `sk:vehicle:testville:${slug}`;
export const line = (slug: string): SkId<'line'> => `sk:line:testville:${slug}`;
export const operator = (slug: string): SkId<'operator'> => `sk:operator:testville:${slug}`;

export function rideInput(
  slug: string,
  route = 'main',
  municipalityCode = '11111',
  travelDate = date,
  dataNature: DataNature = 'manual-verified',
): JourneyRideInput {
  const id: SkId<'ride'> = `sk:ride:testville:${slug}`;
  const origin = station(`${route}-a`);
  const destination = station(`${route}-b`);
  const ride: RideRecord = {
    id,
    externalIds: {},
    names,
    provenance: { sourceIds: ['test-fixture'], dataNature, lastVerifiedAt: null },
    validFrom: '2020-01-01',
    validTo: null,
    travelDate,
    originStationId: origin,
    destinationStationId: destination,
    segmentIds: [segment(route)],
    lineId: line(route),
    vehicleSeriesId: vehicle(route),
    trainNumber: null,
    farePaidYen: 0,
    notes: 'Notes, "with quotes"\nsecond line',
    createdAt: `${date}T10:00:00Z`,
    updatedAt: `${date}T10:00:00Z`,
  };
  return {
    ride,
    segments: [{ rideId: id, segmentId: segment(route), direction: 'forward', operatingKm: 0 }],
    visits: [
      { rideId: id, stationId: origin, visitKind: 'boarded' },
      { rideId: id, stationId: destination, visitKind: 'alighted' },
      { rideId: id, stationId: station(`${route}-intermediate`), visitKind: 'passed_through' },
    ],
    municipalities: [
      { stationId: origin, municipalityCode, names, prefectureCode: municipalityCode.slice(0, 2) },
      {
        stationId: destination,
        municipalityCode,
        names,
        prefectureCode: municipalityCode.slice(0, 2),
      },
    ],
  };
}

export function ticketFor(rideId: SkId<'ride'> | null): CommemorativeTicket {
  return {
    id: 'sk:ticket:testville:collection',
    externalIds: {},
    names,
    provenance: {
      sourceIds: ['test-fixture'],
      dataNature: 'manual-verified',
      lastVerifiedAt: null,
    },
    validFrom: null,
    validTo: null,
    rideId,
    templateId: 'jnr-seiji',
    displayOrigin: names,
    displayDestination: names,
    travelDate: date,
    seatClassLabel: null,
    fareProductKind: null,
    face: null,
    partSet: null,
    nonValidWatermark: COMMEMORATIVE_WATERMARK,
    allowsBarcode: false,
  };
}
