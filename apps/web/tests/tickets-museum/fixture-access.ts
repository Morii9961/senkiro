import {
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTicket,
  type JourneyQuery,
  type JourneyResult,
  type JourneyRideInput,
  type JourneySnapshot,
  type JourneyTicketCandidate,
  makeLocalizedNames,
  type Provenance,
  type SkId,
} from '@senkiro/contracts';
import type { TicketMuseumAccess } from '../../src/features/tickets-museum/index.ts';

const TEST_PROVENANCE: Provenance = {
  sourceIds: ['sk:source:kansai:test-fixture-official-names'],
  dataNature: 'official',
  lastVerifiedAt: '2026-12-03',
  note: 'Test fixture constructed from verified Kansai station names.',
};

export const FIXTURE_QUERY: JourneyQuery = {
  region: 'kansai',
  trackVersion: 'kansai-2026-12-03',
  municipalityVersion: 'estat-a002005212020-v1',
  catalogDate: '2026-12-03',
};

const RIDE_SHINKANSEN: JourneyRideInput = {
  ride: {
    id: 'sk:ride:kansai:fixture-shinkansen-1',
    externalIds: {},
    names: makeLocalizedNames({
      ja: '京都駅（東海道新幹線） → 新大阪（東海道新幹線）',
      en: 'Kyoto Station (Tokaido Shinkansen) → Shin-Osaka (Tokaido Shinkansen)',
      zh: '京都站（东海道新干线） → 新大阪（东海道新干线）',
    }),
    provenance: TEST_PROVENANCE,
    validFrom: '2026-12-03',
    validTo: null,
    travelDate: '2026-12-03',
    originStationId: 'sk:station:kansai:jr-central-kyoto',
    destinationStationId: 'sk:station:kansai:jr-central-shinosaka',
    segmentIds: ['sk:segment:kansai:shinkansen-kyoto-shinosaka'],
    lineId: 'sk:line:kansai:jr-central-tokaido-shinkansen',
    vehicleSeriesId: 'sk:vehicle:jp:n700s',
    trainNumber: 'Nozomi 217',
    farePaidYen: 1440,
    notes: null,
    createdAt: '2026-12-03T09:00:00Z',
    updatedAt: '2026-12-03T09:00:00Z',
  },
  segments: [
    {
      rideId: 'sk:ride:kansai:fixture-shinkansen-1',
      segmentId: 'sk:segment:kansai:shinkansen-kyoto-shinosaka',
      direction: 'forward',
      operatingKm: 39.0,
    },
  ],
  visits: [
    {
      rideId: 'sk:ride:kansai:fixture-shinkansen-1',
      stationId: 'sk:station:kansai:jr-central-kyoto',
      visitKind: 'boarded',
    },
    {
      rideId: 'sk:ride:kansai:fixture-shinkansen-1',
      stationId: 'sk:station:kansai:jr-central-shinosaka',
      visitKind: 'alighted',
    },
  ],
};

const RIDE_HANSHIN_LONG: JourneyRideInput = {
  ride: {
    id: 'sk:ride:kansai:fixture-hanshin-long',
    externalIds: {},
    names: makeLocalizedNames({
      ja: '鳴尾・武庫川女子大前 → 尼崎センタープール前',
      en: 'Naruo-Mukogawajoshidai-Mae → Amagasaki-Centerpool-Mae',
      zh: '鸣尾·武库川女子大前 → 尼崎汽艇比赛场前',
    }),
    provenance: TEST_PROVENANCE,
    validFrom: '2026-12-02',
    validTo: null,
    travelDate: '2026-12-02',
    originStationId: 'sk:station:kansai:hanshin-ksj-006975',
    destinationStationId: 'sk:station:kansai:hanshin-ksj-006988',
    segmentIds: ['sk:segment:kansai:hanshin-1', 'sk:segment:kansai:hanshin-2'],
    lineId: 'sk:line:kansai:hanshin-main',
    vehicleSeriesId: null,
    trainNumber: null,
    farePaidYen: 190,
    notes: null,
    createdAt: '2026-12-02T14:00:00Z',
    updatedAt: '2026-12-02T14:00:00Z',
  },
  segments: [
    {
      rideId: 'sk:ride:kansai:fixture-hanshin-long',
      segmentId: 'sk:segment:kansai:hanshin-1',
      direction: 'forward',
      operatingKm: 1.8,
    },
    {
      rideId: 'sk:ride:kansai:fixture-hanshin-long',
      segmentId: 'sk:segment:kansai:hanshin-2',
      direction: 'forward',
      operatingKm: null,
    },
  ],
  visits: [
    {
      rideId: 'sk:ride:kansai:fixture-hanshin-long',
      stationId: 'sk:station:kansai:hanshin-ksj-006975',
      visitKind: 'boarded',
    },
    {
      rideId: 'sk:ride:kansai:fixture-hanshin-long',
      stationId: 'sk:station:kansai:hanshin-ksj-006980',
      visitKind: 'passed_through',
    },
    {
      rideId: 'sk:ride:kansai:fixture-hanshin-long',
      stationId: 'sk:station:kansai:hanshin-ksj-006988',
      visitKind: 'alighted',
    },
  ],
};

const STATION_NAMES: Readonly<Record<string, ReturnType<typeof makeLocalizedNames>>> = {
  'sk:station:kansai:jr-central-kyoto': makeLocalizedNames({
    ja: '京都駅（東海道新幹線）',
    ja_kana: 'きょうと',
    en: 'Kyoto Station (Tokaido Shinkansen)',
    zh: '京都站（东海道新干线）',
  }),
  'sk:station:kansai:jr-central-shinosaka': makeLocalizedNames({
    ja: '新大阪（東海道新幹線）',
    ja_kana: 'しんおおさか',
    en: 'Shin-Osaka (Tokaido Shinkansen)',
    zh: '新大阪（东海道新干线）',
  }),
  'sk:station:kansai:hanshin-ksj-006975': makeLocalizedNames({
    ja: '鳴尾・武庫川女子大前',
    en: 'Naruo-Mukogawajoshidai-Mae',
    zh: null,
  }),
  'sk:station:kansai:hanshin-ksj-006988': makeLocalizedNames({
    ja: '尼崎センタープール前',
    en: 'Amagasaki-Centerpool-Mae',
    zh: '尼崎汽艇比赛场前',
  }),
  'sk:station:kansai:hankyu-tenjimbashisuji-rokuchome': makeLocalizedNames({
    ja: '天神橋筋六丁目（阪急）',
    ja_kana: 'てんじんばしすじろくちょうめ',
    en: 'Tenjimbashisuji 6-chome (Hankyu)',
    zh: '天神桥筋六丁目（阪急）',
  }),
  'sk:station:kansai:osaka-metro-namba': makeLocalizedNames({
    ja: 'なんば（Osaka Metro）',
    ja_kana: 'なんば',
    en: 'Namba (Osaka Metro)',
    zh: '难波（大阪地铁）',
  }),
};

export const DEFAULT_FIXTURE_TICKETS: readonly CommemorativeTicket[] = [
  {
    id: 'sk:ticket:kansai:fixture-seiji-1',
    externalIds: {},
    names: makeLocalizedNames({
      ja: '京都駅（東海道新幹線） → 新大阪（東海道新幹線）',
      en: 'Kyoto Station (Tokaido Shinkansen) → Shin-Osaka (Tokaido Shinkansen)',
      zh: '京都站（东海道新干线） → 新大阪（东海道新干线）',
    }),
    provenance: TEST_PROVENANCE,
    validFrom: '2026-12-03',
    validTo: null,
    rideId: 'sk:ride:kansai:fixture-shinkansen-1',
    templateId: 'jnr-seiji',
    displayOrigin: STATION_NAMES['sk:station:kansai:jr-central-kyoto'] ?? makeLocalizedNames(),
    displayDestination:
      STATION_NAMES['sk:station:kansai:jr-central-shinosaka'] ?? makeLocalizedNames(),
    travelDate: '2026-12-03',
    seatClassLabel: '普通車指定席',
    nonValidWatermark: COMMEMORATIVE_WATERMARK,
    allowsBarcode: false,
  },
  {
    id: 'sk:ticket:kansai:fixture-showa-2',
    externalIds: {},
    names: makeLocalizedNames({
      ja: '鳴尾・武庫川女子大前 → 尼崎センタープール前',
      en: 'Naruo-Mukogawajoshidai-Mae → Amagasaki-Centerpool-Mae',
      zh: '鳴尾・武庫川女子大前 → 尼崎汽艇比赛场前',
    }),
    provenance: TEST_PROVENANCE,
    validFrom: '2026-12-02',
    validTo: null,
    rideId: 'sk:ride:kansai:fixture-hanshin-long',
    templateId: 'showa-b-ticket',
    displayOrigin: STATION_NAMES['sk:station:kansai:hanshin-ksj-006975'] ?? makeLocalizedNames(),
    displayDestination:
      STATION_NAMES['sk:station:kansai:hanshin-ksj-006988'] ?? makeLocalizedNames(),
    travelDate: '2026-12-02',
    seatClassLabel: null,
    nonValidWatermark: COMMEMORATIVE_WATERMARK,
    allowsBarcode: false,
  },
  {
    id: 'sk:ticket:kansai:fixture-maroon-detached',
    externalIds: {},
    names: makeLocalizedNames({
      ja: '天神橋筋六丁目（阪急） → なんば（Osaka Metro）',
      en: 'Tenjimbashisuji 6-chome (Hankyu) → Namba (Osaka Metro)',
      zh: '天神桥筋六丁目（阪急） → 难波（大阪地铁）',
    }),
    provenance: TEST_PROVENANCE,
    validFrom: '2026-11-28',
    validTo: null,
    rideId: null,
    templateId: 'kansai-maroon',
    displayOrigin:
      STATION_NAMES['sk:station:kansai:hankyu-tenjimbashisuji-rokuchome'] ?? makeLocalizedNames(),
    displayDestination:
      STATION_NAMES['sk:station:kansai:osaka-metro-namba'] ?? makeLocalizedNames(),
    travelDate: '2026-11-28',
    seatClassLabel: null,
    nonValidWatermark: COMMEMORATIVE_WATERMARK,
    allowsBarcode: false,
  },
];

export function createFixtureTicketAccess(options: { empty?: boolean } = {}): TicketMuseumAccess {
  const rides = [RIDE_SHINKANSEN, RIDE_HANSHIN_LONG];
  const saved: CommemorativeTicket[] = options.empty ? [] : [...DEFAULT_FIXTURE_TICKETS];

  return {
    async readJourney(query): Promise<JourneyResult<JourneySnapshot>> {
      return {
        ok: true,
        value: {
          query,
          timeline: rides,
          coverage: {
            totalSegments: 220,
            riddenSegments: 3,
            segmentRatio: 3 / 220,
            isComplete: false,
            knownTotalKm: 812.4,
            knownRiddenKm: 40.8,
            unknownKmSegments: 44,
            knownKmRatio: 40.8 / 812.4,
          },
          counts: {
            riddenSegments: 3,
            visitedStations: 4,
            municipalities: 3,
            prefectures: 2,
            vehicleSeries: 1,
          },
          highlights: {
            segmentIds: [
              'sk:segment:kansai:shinkansen-kyoto-shinosaka',
              'sk:segment:kansai:hanshin-1',
              'sk:segment:kansai:hanshin-2',
            ],
            stationIds: [
              'sk:station:kansai:jr-central-kyoto',
              'sk:station:kansai:jr-central-shinosaka',
              'sk:station:kansai:hanshin-ksj-006975',
              'sk:station:kansai:hanshin-ksj-006988',
            ],
            municipalityCodes: ['26106', '27123', '28204'],
            prefectureCodes: ['26', '27', '28'],
            vehicleSeriesIds: ['sk:vehicle:jp:n700s'],
          },
        },
      };
    },
    async readTicketCandidate(
      rideId: SkId<'ride'>,
    ): Promise<JourneyResult<JourneyTicketCandidate | null>> {
      const found = rides.find((entry) => entry.ride.id === rideId);
      if (!found) {
        return { ok: true, value: null };
      }
      return {
        ok: true,
        value: {
          ride: found.ride,
          originNames: STATION_NAMES[found.ride.originStationId] ?? makeLocalizedNames(),
          destinationNames: STATION_NAMES[found.ride.destinationStationId] ?? makeLocalizedNames(),
        },
      };
    },
    async saveTicket(ticket: CommemorativeTicket): Promise<JourneyResult<CommemorativeTicket>> {
      const existing = saved.find((item) => item.id === ticket.id);
      if (existing) {
        if (JSON.stringify(existing) === JSON.stringify(ticket)) {
          return { ok: true, value: existing };
        }
        return { ok: false, code: 'CONFLICT', message: 'Ticket ID conflict in fixture store' };
      }
      saved.unshift(ticket);
      return { ok: true, value: ticket };
    },
    async listTickets(): Promise<JourneyResult<readonly CommemorativeTicket[]>> {
      return { ok: true, value: [...saved] };
    },
  };
}
