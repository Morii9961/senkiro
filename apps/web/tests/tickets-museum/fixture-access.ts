import {
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTicket,
  type JourneyQuery,
  type JourneyResult,
  type JourneyRideInput,
  type JourneySnapshot,
  type JourneyTicketCandidate,
  type Locale,
  makeLocalizedNames,
  type Provenance,
  resolveLocalizedName,
  type SkId,
} from '@senkiro/contracts';
import {
  buildCommemorativeTicketFromCandidate,
  buildMuseumTicketFace,
  type CityZoneResolutionInput,
  createMemoryTicketFaceStore,
  FARE_PRODUCT_SPECS,
  type MuseumFaceContext,
  type TicketFaceRecord,
  type TicketFaceStore,
  type TicketMuseumAccess,
} from '../../src/features/tickets-museum/index.ts';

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

const RIDE_KYOTO_TENNOJI: JourneyRideInput = {
  ride: {
    id: 'sk:ride:kansai:fixture-kyoto-tennoji',
    externalIds: {},
    names: makeLocalizedNames({
      ja: '京都 → 天王寺',
      en: 'Kyoto → Tennoji',
      zh: '京都 → 天王寺',
    }),
    provenance: TEST_PROVENANCE,
    validFrom: '2026-12-04',
    validTo: null,
    travelDate: '2026-12-04',
    originStationId: 'sk:station:kansai:jr-west-kyoto',
    destinationStationId: 'sk:station:kansai:jr-west-tennoji',
    segmentIds: ['sk:segment:kansai:jr-west-kyoto-tennoji-fixture'],
    lineId: 'sk:line:kansai:jr-west-kyoto',
    vehicleSeriesId: 'sk:vehicle:jp:jr281',
    trainNumber: 'はるか 5号 (fixture)',
    farePaidYen: null,
    notes: 'Fixture ride without Article 86 km evidence or fare quote.',
    createdAt: '2026-12-04T08:51:00Z',
    updatedAt: '2026-12-04T08:51:00Z',
  },
  segments: [
    {
      rideId: 'sk:ride:kansai:fixture-kyoto-tennoji',
      segmentId: 'sk:segment:kansai:jr-west-kyoto-tennoji-fixture',
      direction: 'forward',
      operatingKm: 49.4,
    },
  ],
  visits: [
    {
      rideId: 'sk:ride:kansai:fixture-kyoto-tennoji',
      stationId: 'sk:station:kansai:jr-west-kyoto',
      visitKind: 'boarded',
    },
    {
      rideId: 'sk:ride:kansai:fixture-kyoto-tennoji',
      stationId: 'sk:station:kansai:jr-west-tennoji',
      visitKind: 'alighted',
    },
  ],
};

const RIDE_SHINOSAKA_TOKYO: JourneyRideInput = {
  ride: {
    id: 'sk:ride:kansai:fixture-shinosaka-tokyo',
    externalIds: {},
    names: makeLocalizedNames({
      ja: '新大阪 → 東京（フィクスチャ）',
      en: 'Shin-Osaka → Tokyo (Fixture)',
      zh: '新大阪 → 东京（夹具）',
    }),
    provenance: TEST_PROVENANCE,
    validFrom: '2026-12-05',
    validTo: null,
    travelDate: '2026-12-05',
    originStationId: 'sk:station:kansai:jr-central-shinosaka',
    destinationStationId: 'sk:station:kansai:fixture-tokyo-outside',
    segmentIds: ['sk:segment:kansai:shinkansen-shinosaka-tokyo-fixture'],
    lineId: 'sk:line:kansai:jr-central-tokaido-shinkansen',
    vehicleSeriesId: 'sk:vehicle:jp:n700s',
    trainNumber: 'Nozomi 20 (fixture)',
    farePaidYen: null,
    notes: 'Fixture ride with 556.4 km Osaka central-station Article 86 evidence.',
    createdAt: '2026-12-05T10:15:00Z',
    updatedAt: '2026-12-05T10:15:00Z',
  },
  segments: [
    {
      rideId: 'sk:ride:kansai:fixture-shinosaka-tokyo',
      segmentId: 'sk:segment:kansai:shinkansen-shinosaka-tokyo-fixture',
      direction: 'forward',
      operatingKm: 552.6,
    },
  ],
  visits: [
    {
      rideId: 'sk:ride:kansai:fixture-shinosaka-tokyo',
      stationId: 'sk:station:kansai:jr-central-shinosaka',
      visitKind: 'boarded',
    },
    {
      rideId: 'sk:ride:kansai:fixture-shinosaka-tokyo',
      stationId: 'sk:station:kansai:fixture-tokyo-outside',
      visitKind: 'alighted',
    },
  ],
};

const RIDE_TENNOJI_KIX: JourneyRideInput = {
  ride: {
    id: 'sk:ride:kansai:fixture-tennoji-kix',
    externalIds: {},
    names: makeLocalizedNames({
      ja: '天王寺 → 関西空港',
      en: 'Tennoji → Kansai Airport',
      zh: '天王寺 → 关西空港',
    }),
    provenance: TEST_PROVENANCE,
    validFrom: '2026-12-04',
    validTo: null,
    travelDate: '2026-12-04',
    originStationId: 'sk:station:kansai:jr-west-tennoji',
    destinationStationId: 'sk:station:kansai:jr-west-kansai-airport',
    segmentIds: ['sk:segment:kansai:jr-west-tennoji-kix-fixture'],
    lineId: 'sk:line:kansai:jr-west-kansai-airport',
    vehicleSeriesId: 'sk:vehicle:jp:jr281',
    trainNumber: 'はるか 11号 (fixture)',
    farePaidYen: null,
    notes: 'Fixture ride demonstrating reserved limited express seat/car/times.',
    createdAt: '2026-12-04T09:15:00Z',
    updatedAt: '2026-12-04T09:15:00Z',
  },
  segments: [
    {
      rideId: 'sk:ride:kansai:fixture-tennoji-kix',
      segmentId: 'sk:segment:kansai:jr-west-tennoji-kix-fixture',
      direction: 'forward',
      operatingKm: 42.8,
    },
  ],
  visits: [
    {
      rideId: 'sk:ride:kansai:fixture-tennoji-kix',
      stationId: 'sk:station:kansai:jr-west-tennoji',
      visitKind: 'boarded',
    },
    {
      rideId: 'sk:ride:kansai:fixture-tennoji-kix',
      stationId: 'sk:station:kansai:jr-west-kansai-airport',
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
  'sk:station:kansai:jr-west-kyoto': makeLocalizedNames({
    ja: '京都',
    ja_kana: 'きょうと',
    en: 'Kyoto',
    zh: '京都',
  }),
  'sk:station:kansai:jr-west-tennoji': makeLocalizedNames({
    ja: '天王寺',
    ja_kana: 'てんのうじ',
    en: 'Tennoji',
    zh: '天王寺',
  }),
  'sk:station:kansai:jr-west-kansai-airport': makeLocalizedNames({
    ja: '関西空港',
    ja_kana: 'かんさいくうこう',
    en: 'Kansai Airport',
    zh: '关西空港',
  }),
  'sk:station:kansai:fixture-tokyo-outside': makeLocalizedNames({
    ja: '東京（フィクスチャ）',
    ja_kana: 'とうきょう',
    en: 'Tokyo (Fixture)',
    zh: '东京（夹具）',
  }),
};

function candidateFromRide(entry: JourneyRideInput): JourneyTicketCandidate {
  return {
    ride: entry.ride,
    originNames: STATION_NAMES[entry.ride.originStationId] ?? makeLocalizedNames(),
    destinationNames: STATION_NAMES[entry.ride.destinationStationId] ?? makeLocalizedNames(),
  };
}

export function resolveFixtureCityZoneEvidence(
  candidate: JourneyTicketCandidate,
): Pick<CityZoneResolutionInput, 'originEvidence' | 'destinationEvidence'> {
  if (candidate.ride.id === 'sk:ride:kansai:fixture-shinosaka-tokyo') {
    return {
      originEvidence: {
        isVerifiedJrOrdinaryJourney: true,
        centralStationOperatingKm: 556.4,
        actualRiddenKm: 552.6,
        exitsAndReentersZone: false,
        evidenceSourceRef: 'JR旅客営業規則 第86条第1項第5号（テスト夾具：大阪中心駅 556.4 km）',
      },
    };
  }
  return {};
}

export function resolveFixtureFaceContext(
  candidate: JourneyTicketCandidate,
): MuseumFaceContext | null {
  const lineId = candidate.ride.lineId ?? '';
  if (lineId.includes('jr-west')) {
    return { issuerLabel: 'JR西日本', issuerSourceRef: 'fixture:lineId' };
  }
  if (lineId.includes('jr-central')) {
    return { issuerLabel: 'JR東海', issuerSourceRef: 'fixture:lineId' };
  }
  if (lineId.includes('hanshin')) {
    return { issuerLabel: '阪神電車', issuerSourceRef: 'fixture:lineId' };
  }
  return null;
}

export function fixtureStationLabel(id: SkId<'station'>, lang: Locale): string {
  const names = STATION_NAMES[id];
  if (!names) {
    return id;
  }
  return resolveLocalizedName(names, lang).text;
}

const SHINOSAKA_TOKYO_CANDIDATE = candidateFromRide(RIDE_SHINOSAKA_TOKYO);
const KYOTO_TENNOJI_CANDIDATE = candidateFromRide(RIDE_KYOTO_TENNOJI);
const TENNOJI_KIX_CANDIDATE = candidateFromRide(RIDE_TENNOJI_KIX);
const HANSHIN_LONG_CANDIDATE = candidateFromRide(RIDE_HANSHIN_LONG);

const FIXTURE_JR_FARE_ZONE_FACE = buildMuseumTicketFace({
  kind: 'jr-fare',
  candidate: SHINOSAKA_TOKYO_CANDIDATE,
  context: resolveFixtureFaceContext(SHINOSAKA_TOKYO_CANDIDATE),
  soleProductForRide: true,
});
const FIXTURE_JR_FARE_ZONE_TICKET = buildCommemorativeTicketFromCandidate({
  ticketId: 'sk:ticket:kansai:fixture-jr-fare-zone',
  templateId: FARE_PRODUCT_SPECS['jr-fare'].fallbackTemplateId,
  candidate: SHINOSAKA_TOKYO_CANDIDATE,
  ...resolveFixtureCityZoneEvidence(SHINOSAKA_TOKYO_CANDIDATE),
  productKind: 'jr-fare',
  face: FIXTURE_JR_FARE_ZONE_FACE,
  partSet: null,
});

const FIXTURE_KYOTO_TENNOJI_FARE_FACE = buildMuseumTicketFace({
  kind: 'jr-fare',
  candidate: KYOTO_TENNOJI_CANDIDATE,
  context: resolveFixtureFaceContext(KYOTO_TENNOJI_CANDIDATE),
  soleProductForRide: false,
});
const FIXTURE_KYOTO_TENNOJI_FARE_TICKET = buildCommemorativeTicketFromCandidate({
  ticketId: 'sk:ticket:kansai:fixture-kyoto-tennoji-fare',
  templateId: FARE_PRODUCT_SPECS['jr-fare'].fallbackTemplateId,
  candidate: KYOTO_TENNOJI_CANDIDATE,
  productKind: 'jr-fare',
  face: FIXTURE_KYOTO_TENNOJI_FARE_FACE,
  partSet: { setId: 'set-kyoto-tennoji', part: 1, partCount: 2 },
});

const FIXTURE_KYOTO_TENNOJI_UNRESERVED_FACE = buildMuseumTicketFace({
  kind: 'jr-ltd-exp-unreserved',
  candidate: KYOTO_TENNOJI_CANDIDATE,
  context: resolveFixtureFaceContext(KYOTO_TENNOJI_CANDIDATE),
  soleProductForRide: false,
});
const FIXTURE_KYOTO_TENNOJI_UNRESERVED_TICKET = buildCommemorativeTicketFromCandidate({
  ticketId: 'sk:ticket:kansai:fixture-kyoto-tennoji-unreserved',
  templateId: FARE_PRODUCT_SPECS['jr-ltd-exp-unreserved'].fallbackTemplateId,
  candidate: KYOTO_TENNOJI_CANDIDATE,
  productKind: 'jr-ltd-exp-unreserved',
  face: FIXTURE_KYOTO_TENNOJI_UNRESERVED_FACE,
  partSet: { setId: 'set-kyoto-tennoji', part: 2, partCount: 2 },
});

const FIXTURE_TENNOJI_KIX_FARE_FACE = buildMuseumTicketFace({
  kind: 'jr-fare',
  candidate: TENNOJI_KIX_CANDIDATE,
  context: resolveFixtureFaceContext(TENNOJI_KIX_CANDIDATE),
  soleProductForRide: false,
});
const FIXTURE_TENNOJI_KIX_FARE_TICKET = buildCommemorativeTicketFromCandidate({
  ticketId: 'sk:ticket:kansai:fixture-tennoji-kix-fare',
  templateId: FARE_PRODUCT_SPECS['jr-fare'].fallbackTemplateId,
  candidate: TENNOJI_KIX_CANDIDATE,
  productKind: 'jr-fare',
  face: FIXTURE_TENNOJI_KIX_FARE_FACE,
  partSet: { setId: 'set-tennoji-kix', part: 1, partCount: 2 },
});

const FIXTURE_TENNOJI_KIX_RESERVED_FACE = buildMuseumTicketFace({
  kind: 'jr-ltd-exp-reserved',
  candidate: TENNOJI_KIX_CANDIDATE,
  context: resolveFixtureFaceContext(TENNOJI_KIX_CANDIDATE),
  userInput: { departureTime: '09:15', arrivalTime: '09:50', car: '4', seat: '7A' },
  soleProductForRide: false,
});
const FIXTURE_TENNOJI_KIX_RESERVED_TICKET = buildCommemorativeTicketFromCandidate({
  ticketId: 'sk:ticket:kansai:fixture-tennoji-kix-reserved',
  templateId: FARE_PRODUCT_SPECS['jr-ltd-exp-reserved'].fallbackTemplateId,
  candidate: TENNOJI_KIX_CANDIDATE,
  productKind: 'jr-ltd-exp-reserved',
  face: FIXTURE_TENNOJI_KIX_RESERVED_FACE,
  partSet: { setId: 'set-tennoji-kix', part: 2, partCount: 2 },
});

const FIXTURE_HANSHIN_PRIVATE_FACE = buildMuseumTicketFace({
  kind: 'private-fare',
  candidate: HANSHIN_LONG_CANDIDATE,
  context: resolveFixtureFaceContext(HANSHIN_LONG_CANDIDATE),
  soleProductForRide: true,
});
const FIXTURE_HANSHIN_PRIVATE_TICKET = buildCommemorativeTicketFromCandidate({
  ticketId: 'sk:ticket:kansai:fixture-hanshin-private',
  templateId: FARE_PRODUCT_SPECS['private-fare'].fallbackTemplateId,
  candidate: HANSHIN_LONG_CANDIDATE,
  productKind: 'private-fare',
  face: FIXTURE_HANSHIN_PRIVATE_FACE,
  partSet: null,
});

export const DEFAULT_FIXTURE_FACE_RECORDS: readonly TicketFaceRecord[] = [
  {
    ticketId: FIXTURE_JR_FARE_ZONE_TICKET.id,
    setId: 'set-shinosaka-tokyo',
    part: 1,
    partCount: 1,
    face: FIXTURE_JR_FARE_ZONE_FACE,
  },
  {
    ticketId: FIXTURE_KYOTO_TENNOJI_FARE_TICKET.id,
    setId: 'set-kyoto-tennoji',
    part: 1,
    partCount: 2,
    face: FIXTURE_KYOTO_TENNOJI_FARE_FACE,
  },
  {
    ticketId: FIXTURE_KYOTO_TENNOJI_UNRESERVED_TICKET.id,
    setId: 'set-kyoto-tennoji',
    part: 2,
    partCount: 2,
    face: FIXTURE_KYOTO_TENNOJI_UNRESERVED_FACE,
  },
  {
    ticketId: FIXTURE_TENNOJI_KIX_FARE_TICKET.id,
    setId: 'set-tennoji-kix',
    part: 1,
    partCount: 2,
    face: FIXTURE_TENNOJI_KIX_FARE_FACE,
  },
  {
    ticketId: FIXTURE_TENNOJI_KIX_RESERVED_TICKET.id,
    setId: 'set-tennoji-kix',
    part: 2,
    partCount: 2,
    face: FIXTURE_TENNOJI_KIX_RESERVED_FACE,
  },
  {
    ticketId: FIXTURE_HANSHIN_PRIVATE_TICKET.id,
    setId: 'set-hanshin-private',
    part: 1,
    partCount: 1,
    face: FIXTURE_HANSHIN_PRIVATE_FACE,
  },
];

export function createFixtureFaceStore(options: { empty?: boolean } = {}): TicketFaceStore {
  return createMemoryTicketFaceStore(options.empty ? [] : DEFAULT_FIXTURE_FACE_RECORDS);
}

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
    fareProductKind: null,
    face: null,
    partSet: null,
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
    fareProductKind: null,
    face: null,
    partSet: null,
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
    fareProductKind: null,
    face: null,
    partSet: null,
    nonValidWatermark: COMMEMORATIVE_WATERMARK,
    allowsBarcode: false,
  },
  FIXTURE_JR_FARE_ZONE_TICKET,
  FIXTURE_KYOTO_TENNOJI_FARE_TICKET,
  FIXTURE_KYOTO_TENNOJI_UNRESERVED_TICKET,
  FIXTURE_TENNOJI_KIX_FARE_TICKET,
  FIXTURE_TENNOJI_KIX_RESERVED_TICKET,
  FIXTURE_HANSHIN_PRIVATE_TICKET,
];

export function createFixtureTicketAccess(options: { empty?: boolean } = {}): TicketMuseumAccess {
  const rides = [
    RIDE_SHINKANSEN,
    RIDE_HANSHIN_LONG,
    RIDE_KYOTO_TENNOJI,
    RIDE_SHINOSAKA_TOKYO,
    RIDE_TENNOJI_KIX,
  ];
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
            riddenSegments: 6,
            segmentRatio: 6 / 220,
            isComplete: false,
            knownTotalKm: 812.4,
            knownRiddenKm: 685.6,
            unknownKmSegments: 44,
            knownKmRatio: 685.6 / 812.4,
          },
          counts: {
            riddenSegments: 6,
            visitedStations: 8,
            municipalities: 5,
            prefectures: 3,
            vehicleSeries: 2,
          },
          highlights: {
            segmentIds: [
              'sk:segment:kansai:shinkansen-kyoto-shinosaka',
              'sk:segment:kansai:hanshin-1',
              'sk:segment:kansai:hanshin-2',
              'sk:segment:kansai:jr-west-kyoto-tennoji-fixture',
              'sk:segment:kansai:shinkansen-shinosaka-tokyo-fixture',
              'sk:segment:kansai:jr-west-tennoji-kix-fixture',
            ],
            stationIds: [
              'sk:station:kansai:jr-central-kyoto',
              'sk:station:kansai:jr-central-shinosaka',
              'sk:station:kansai:hanshin-ksj-006975',
              'sk:station:kansai:hanshin-ksj-006988',
              'sk:station:kansai:jr-west-kyoto',
              'sk:station:kansai:jr-west-tennoji',
              'sk:station:kansai:jr-west-kansai-airport',
              'sk:station:kansai:fixture-tokyo-outside',
            ],
            municipalityCodes: ['26106', '27123', '27213', '28204', '13101'],
            prefectureCodes: ['26', '27', '28', '13'],
            vehicleSeriesIds: ['sk:vehicle:jp:n700s', 'sk:vehicle:jp:jr281'],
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
        value: candidateFromRide(found),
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
