/**
 * Demo route scenario for Vitest and Playwright. TEST / PREVIEW DATA ONLY.
 *
 * Station, line, operator and in-station place IDs are real registry IDs (so the Atlas
 * names and the Umeda / Kyoto station models resolve), but every number here — running
 * times, headways, transfer counts, fares, rule references — is synthetic and marked
 * `dataNature: 'synthetic'`. Rule links point at `senkiro.invalid`, never at an operator.
 * The app labels every surface fed by this scenario as demo data. It is never part of the
 * app bundle: tests inject it through `window.__SENKIRO_ROUTE_PREVIEW__`.
 *
 * Runtime-import free (type imports only) so Playwright can load it.
 */
import type {
  FareExplanationNode,
  FareQuote,
  FareQuoteRequest,
  FareQuoteStatus,
  HubTransferPreview,
  ItineraryFare,
  ItineraryFareComponent,
  LocalizedNames,
  Provenance,
  RouteArea,
  RouteItinerary,
  RouteLeg,
  RouteRideLeg,
  RouteTransferLeg,
  RouteWarning,
  ServiceFareProducts,
  SkId,
  SurchargeType,
} from '@senkiro/contracts';
import type { RouteScenario } from '../../src/features/route/preview-port.ts';

export const DEMO_TRAVEL_DATE = '2026-12-05';
const RULE_VERSION = 'demo-2026-12';
const RULE_VALID_FROM = '2026-10-01';
const DISCLAIMER = 'SENKIRO demo data: synthetic fares, not an operator tariff.';

const provenance: Provenance = {
  sourceIds: ['sk:source:local:web-route-fixture'],
  dataNature: 'synthetic',
  lastVerifiedAt: null,
  note: 'SENKIRO web route demo fixture; every number is synthetic.',
};

const st = (slug: string) => `sk:station:kansai:${slug}` as SkId<'station'>;
const ln = (slug: string) => `sk:line:kansai:${slug}` as SkId<'line'>;
const op = (slug: string) => `sk:operator:jp:${slug}` as SkId<'operator'>;
const sv = (slug: string) => `sk:service:kansai:demo-${slug}` as SkId<'service'>;
const sg = (slug: string) => `sk:segment:kansai:demo-${slug}` as SkId<'segment'>;
const pl = (slug: string) => `sk:place:${slug}` as SkId<'place'>;

function names(zh: string, ja: string, en: string): LocalizedNames {
  return { ja, ja_kana: null, en, zh };
}

export const STATIONS = {
  jrOsaka: st('jr-west-osaka'),
  jrShinOsaka: st('jr-west-shinosaka'),
  jrKyoto: st('jr-west-kyoto'),
  centralShinOsaka: st('jr-central-shinosaka'),
  centralKyoto: st('jr-central-kyoto'),
  hankyuUmeda: st('hankyu-osaka-umeda'),
  kawaramachi: st('hankyu-kyoto-kawaramachi'),
  metroUmeda: st('osaka-metro-umeda'),
  metroYodoyabashi: st('osaka-metro-yodoyabashi'),
  keihanYodoyabashi: st('keihan-yodoyabashi'),
  gionShijo: st('keihan-gion-shijo'),
  subwayKyoto: st('kyoto-subway-kyoto'),
  subwayShijo: st('kyoto-subway-shijo'),
  hankyuKarasuma: st('hankyu-karasuma'),
} as const;

export const AREAS = {
  umeda: 'sk:area:kansai:osaka-umeda' as SkId<'area'>,
  kyotoStation: 'sk:area:kansai:kyoto-station' as SkId<'area'>,
  shijo: 'sk:area:kansai:kyoto-shijo' as SkId<'area'>,
};

function area(
  id: SkId<'area'>,
  localized: LocalizedNames,
  members: RouteArea['members'],
): RouteArea {
  return {
    id,
    externalIds: {},
    names: localized,
    provenance,
    validFrom: null,
    validTo: null,
    region: 'kansai',
    members,
  };
}

const core = (stationId: SkId<'station'>) => ({
  stationId,
  role: 'core' as const,
  accessNote: null,
});

export const DEMO_AREAS: RouteArea[] = [
  area(AREAS.umeda, { ja: '梅田', ja_kana: 'うめだ', en: 'Umeda', zh: '梅田' }, [
    core(STATIONS.jrOsaka),
    core(STATIONS.hankyuUmeda),
    core(STATIONS.metroUmeda),
    {
      stationId: STATIONS.keihanYodoyabashi,
      role: 'nearby',
      accessNote: names(
        '不在梅田复合体内（演示）',
        '梅田の駅複合体外（デモ）',
        'Outside the Umeda complex (demo)',
      ),
    },
  ]),
  area(
    AREAS.kyotoStation,
    { ja: '京都駅', ja_kana: 'きょうとえき', en: 'Kyoto Station', zh: '京都站' },
    [core(STATIONS.jrKyoto), core(STATIONS.centralKyoto), core(STATIONS.subwayKyoto)],
  ),
  area(
    AREAS.shijo,
    { ja: '四条河原町', ja_kana: 'しじょうかわらまち', en: 'Shijo-Kawaramachi', zh: '四条河原町' },
    [
      core(STATIONS.kawaramachi),
      core(STATIONS.gionShijo),
      {
        stationId: STATIONS.subwayShijo,
        role: 'nearby',
        accessNote: names(
          '四条乌丸一带（演示）',
          '四条烏丸付近（デモ）',
          'Shijo-Karasuma side (demo)',
        ),
      },
    ],
  ),
];

// ── Legs ──────────────────────────────────────────────────────────────────────────────

const NO_PRODUCTS: ServiceFareProducts = { required: [], optional: [], unsupportedRequired: [] };

interface RideSpec {
  id: string;
  service: string;
  category: string;
  operator: string;
  line: string;
  from: SkId<'station'>;
  to: SkId<'station'>;
  minutes: number;
  headway: [number, number] | null;
  products?: ServiceFareProducts | null;
}

function ride(spec: RideSpec): RouteRideLeg {
  return {
    kind: 'ride',
    id: spec.id,
    servicePatternId: sv(spec.service),
    serviceCategory: spec.category,
    tripId: null,
    trainNumber: null,
    operatorIds: [op(spec.operator)],
    railLineIds: [ln(spec.line)],
    throughServiceId: null,
    boardStationId: spec.from,
    alightStationId: spec.to,
    stopStationIds: [spec.from, spec.to],
    segmentIds: [sg(`${spec.service}-${spec.id}`)],
    departureTime: null,
    arrivalTime: null,
    rideMinutes: spec.minutes,
    headway: spec.headway === null ? null : { min: spec.headway[0], max: spec.headway[1] },
    schedulePrecision: 'frequency',
    fareProducts: spec.products === undefined ? NO_PRODUCTS : spec.products,
    provenance,
  };
}

interface TransferSpec {
  id: string;
  from: SkId<'station'>;
  to: SkId<'station'>;
  complexId: SkId<'complex'> | null;
  gateType: RouteTransferLeg['gateType'];
  gatePasses: number | null;
  levelChanges: number | null;
  stepFree: boolean | null;
  basis: RouteTransferLeg['allowanceBasis'];
  allowance: number;
  preview?: HubTransferPreview;
}

function transfer(spec: TransferSpec): RouteTransferLeg {
  return {
    kind: 'transfer',
    id: spec.id,
    fromStationId: spec.from,
    toStationId: spec.to,
    complexId: spec.complexId,
    gateType: spec.gateType,
    gatePasses: spec.gatePasses,
    levelChanges: spec.levelChanges,
    stepFree: spec.stepFree,
    inferredLinkCount: spec.gatePasses === null ? null : 0,
    allowanceMinutes: spec.allowance,
    allowanceBasis: spec.basis,
    allowancePolicy: 'sk-transfer-allowance-v1',
    walkingMinutes: null,
    preview: spec.preview ?? null,
  };
}

const warn = (code: RouteWarning['code'], legIds: string[], message: LocalizedNames) => ({
  code,
  legIds,
  message,
});

const FREQUENCY_WARNING = (legIds: string[]) =>
  warn(
    'frequency-schedule',
    legIds,
    names(
      '按官方标准所要时分与发车间隔估算（演示）',
      '標準所要時間と運転間隔による推定（デモ）',
      'Estimated from standard running times and headways (demo)',
    ),
  );
const TRANSFER_WARNING = (legIds: string[]) =>
  warn(
    'transfer-estimated',
    legIds,
    names(
      '换乘预留为估算值，不是实测步行时间',
      '乗換の余裕は推定値で、実測の徒歩時間ではありません',
      'Transfer allowances are estimates, not measured walking times',
    ),
  );

// ── Fares ─────────────────────────────────────────────────────────────────────────────

interface QuoteSpec {
  slug: string;
  request: FareQuoteRequest;
  status: FareQuoteStatus;
  reason: string;
  items?: { label: string; kind: 'base_fare' | 'surcharge'; operator: string; yen: number }[];
  rule: { id: string; article: string };
}

const ruleUrl = (id: string) => `https://senkiro.invalid/demo/rules/${id}`;

export function demoQuote(spec: QuoteSpec): FareQuote {
  const common = {
    id: `sk:quote:demo:${spec.slug}` as SkId<'quote'>,
    statusReason: spec.reason,
    request: spec.request,
    isSyntheticTariff: true,
    tariffDisclaimer: DISCLAIMER,
    actualPath: null,
    billedPath: null,
    pathsDiffer: false,
    pathDiffSummary: null,
    validityDays: spec.status === 'OK' ? 1 : null,
    stopoverAllowed: spec.status === 'OK' ? false : null,
    explanation: [
      {
        ruleId: spec.rule.id,
        articleRef: spec.rule.article,
        officialUrl: ruleUrl(spec.rule.id),
        applied: spec.status === 'OK',
        status: spec.status === 'OK' ? ('APPLIED' as const) : ('REJECTED' as const),
        reason: spec.reason,
      },
    ],
    ruleVersionUsed: RULE_VERSION,
    provenance,
  };
  if (spec.status === 'OK') {
    const breakdown = (spec.items ?? []).map((item) => ({
      label: item.label,
      productKind: item.kind,
      operatorId: op(item.operator),
      distanceKm: null,
      amountYen: item.yen,
      dataNature: 'synthetic' as const,
      notes: 'demo',
    }));
    return {
      ...common,
      status: 'OK',
      totalAmountYen: breakdown.reduce((sum, item) => sum + (item.amountYen ?? 0), 0),
      breakdown,
    };
  }
  return { ...common, status: spec.status, totalAmountYen: null, breakdown: [] };
}

interface ComponentSpec {
  id: string;
  kind: 'base_fare' | 'surcharge';
  legIds: string[];
  operator: string;
  from: SkId<'station'>;
  to: SkId<'station'>;
  surcharge?: SurchargeType;
  label: LocalizedNames;
  status: FareQuoteStatus;
  yen: number | null;
  reason: string;
  rule: { id: string; article: string };
}

function component(spec: ComponentSpec): {
  component: ItineraryFareComponent;
  node: FareExplanationNode;
} {
  const request: FareQuoteRequest = {
    originStationId: spec.from,
    destinationStationId: spec.to,
    travelDate: DEMO_TRAVEL_DATE,
    ticketType: 'ic_card',
    ...(spec.surcharge === undefined ? {} : { surchargeType: spec.surcharge }),
  };
  const quote = demoQuote({
    slug: spec.id.replaceAll(':', '-').replaceAll('_', '-'),
    request,
    status: spec.status,
    reason: spec.reason,
    items:
      spec.yen === null
        ? []
        : [
            {
              label: spec.label.en ?? spec.id,
              kind: spec.kind,
              operator: spec.operator,
              yen: spec.yen,
            },
          ],
    rule: spec.rule,
  });
  const rule = {
    ruleId: spec.rule.id,
    articleRef: spec.rule.article,
    officialUrl: ruleUrl(spec.rule.id),
    ruleVersion: RULE_VERSION,
    validFrom: RULE_VALID_FROM,
  };
  const ok = spec.status === 'OK';
  return {
    component: {
      id: spec.id,
      kind: spec.kind,
      legIds: spec.legIds,
      operatorIds: [op(spec.operator)],
      quote,
    },
    node: {
      id: `node:${spec.id}`,
      label: spec.label,
      amountYen: ok ? spec.yen : null,
      status: spec.status,
      rule: null,
      children: [
        {
          id: `node:${spec.id}:rule`,
          label: names(
            ok ? '适用的运价规则（演示）' : `未能计价：${spec.reason}`,
            ok ? '適用した運賃規則（デモ）' : `計算できません：${spec.reason}`,
            ok ? 'Applied fare rule (demo)' : `Not priced: ${spec.reason}`,
          ),
          amountYen: ok ? spec.yen : null,
          status: spec.status,
          rule,
          children: [],
        },
      ],
    },
  };
}

function itineraryFare(itineraryId: string, parts: ReturnType<typeof component>[]): ItineraryFare {
  const components = parts.map((part) => part.component);
  const tree = parts.map((part) => part.node);
  const firstBad = components.find((item) => item.quote.status !== 'OK');
  const common = {
    itineraryId,
    travelDate: DEMO_TRAVEL_DATE,
    ticketType: 'ic_card' as const,
    components,
    tree,
    disclaimers: [DISCLAIMER],
  };
  if (firstBad === undefined || firstBad.quote.status === 'OK') {
    return {
      ...common,
      status: 'OK',
      statusReason: 'Demo data: every component priced.',
      totalAmountYen: components.reduce(
        (sum, item) => sum + (item.quote.status === 'OK' ? item.quote.totalAmountYen : 0),
        0,
      ),
    };
  }
  return {
    ...common,
    status: firstBad.quote.status,
    statusReason: firstBad.quote.statusReason,
    totalAmountYen: null,
  };
}

const RULES = {
  jr: { id: 'demo-jr-west-base', article: 'Demo §1' },
  hankyu: { id: 'demo-hankyu-base', article: 'Demo §2' },
  keihan: { id: 'demo-keihan-base', article: 'Demo §3' },
  metro: { id: 'demo-osaka-metro-base', article: 'Demo §4' },
  subway: { id: 'demo-kyoto-subway-base', article: 'Demo §5' },
  privace: { id: 'demo-hankyu-privace', article: 'Demo §6' },
  aSeat: { id: 'demo-jr-west-a-seat', article: 'Demo §7' },
  express: { id: 'demo-shinkansen-express', article: 'Demo §8' },
  premium: { id: 'demo-keihan-premium', article: 'Demo §9' },
};

const base = (
  id: string,
  legIds: string[],
  operator: string,
  from: SkId<'station'>,
  to: SkId<'station'>,
  yen: number,
  label: LocalizedNames,
  rule: { id: string; article: string },
) =>
  component({
    id,
    kind: 'base_fare',
    legIds,
    operator,
    from,
    to,
    label,
    status: 'OK',
    yen,
    reason: 'Demo tariff applied.',
    rule,
  });

const extra = (
  legId: string,
  product: SurchargeType,
  operator: string,
  from: SkId<'station'>,
  to: SkId<'station'>,
  yen: number,
  label: LocalizedNames,
  rule: { id: string; article: string },
) =>
  component({
    id: `surcharge:${legId}:${product}`,
    kind: 'surcharge',
    legIds: [legId],
    operator,
    from,
    to,
    surcharge: product,
    label,
    status: 'OK',
    yen,
    reason: 'Demo surcharge applied.',
    rule,
  });

// ── Itineraries ───────────────────────────────────────────────────────────────────────

interface ItinerarySpec {
  id: string;
  legs: RouteLeg[];
  warnings?: RouteWarning[];
  fare: (id: string) => ItineraryFare;
}

function itinerary(spec: ItinerarySpec): RouteItinerary {
  const rides = spec.legs.filter((leg): leg is RouteRideLeg => leg.kind === 'ride');
  const transfers = spec.legs.filter((leg): leg is RouteTransferLeg => leg.kind === 'transfer');
  const minMinutes =
    rides.reduce((sum, leg) => sum + leg.rideMinutes, 0) +
    transfers.reduce((sum, leg) => sum + leg.allowanceMinutes, 0);
  const headways = rides.map((leg) => leg.headway);
  const known = headways.every((h) => h !== null);
  const expected = known
    ? minMinutes + headways.reduce((sum, h) => sum + (h?.max ?? 0) / 2, 0)
    : null;
  const max = known ? minMinutes + headways.reduce((sum, h) => sum + (h?.max ?? 0), 0) : null;
  let stepFree: boolean | null = true;
  let gatePasses: number | null = 0;
  for (const leg of transfers) {
    if (leg.stepFree === false || (stepFree === true && leg.stepFree === null)) {
      stepFree = leg.stepFree;
    }
    gatePasses =
      gatePasses === null || leg.gatePasses === null ? null : gatePasses + leg.gatePasses;
  }
  const operatorIds = [...new Set(rides.flatMap((leg) => leg.operatorIds))];
  const first = rides[0];
  const last = rides.at(-1);
  if (first === undefined || last === undefined) {
    throw new Error('itinerary needs rides');
  }
  return {
    id: spec.id,
    originStationId: first.boardStationId,
    destinationStationId: last.alightStationId,
    legs: spec.legs,
    duration: { nature: 'frequency', minMinutes, expectedMinutes: expected, maxMinutes: max },
    transfers: transfers.length,
    operatorIds,
    usesShinkansen: rides.some((leg) =>
      leg.railLineIds.includes(ln('jr-central-tokaido-shinkansen')),
    ),
    requiresSurcharge: rides.some((leg) => (leg.fareProducts?.required.length ?? 0) > 0),
    stepFree,
    gatePasses,
    schedulePrecision: 'frequency',
    fare: spec.fare(spec.id),
    warnings: [
      FREQUENCY_WARNING(rides.map((leg) => leg.id)),
      ...(transfers.length > 0 ? [TRANSFER_WARNING(transfers.map((leg) => leg.id))] : []),
      ...(spec.warnings ?? []),
    ],
    provenance,
  };
}

const L = {
  jr: names('JR 普通运费', 'JR 普通運賃', 'JR base fare'),
  hankyu: names('阪急普通运费', '阪急 普通運賃', 'Hankyu base fare'),
  keihan: names('京阪普通运费', '京阪 普通運賃', 'Keihan base fare'),
  metro: names('Osaka Metro 普通运费', 'Osaka Metro 普通運賃', 'Osaka Metro base fare'),
  subway: names('京都市营地铁普通运费', '京都市営地下鉄 普通運賃', 'Kyoto Subway base fare'),
  privace: names('PRiVACE 座席费', 'PRiVACE 座席指定料金', 'PRiVACE seat fee'),
  aSeat: names('A 座席座席费', 'Aシート 座席指定券', 'A-Seat seat fee'),
  nonReserved: names(
    '新干线自由席特急费',
    '新幹線 自由席特急料金',
    'Shinkansen non-reserved express fee',
  ),
  reserved: names('新干线指定席特急费', '新幹線 指定席特急料金', 'Shinkansen reserved express fee'),
  premium: names('Premium Car 座席费', 'プレミアムカー料金', 'Premium Car seat fee'),
};

const HANKYU_PRODUCTS: ServiceFareProducts = {
  required: [],
  optional: ['privace'],
  unsupportedRequired: [],
};
const SPECIAL_RAPID_PRODUCTS: ServiceFareProducts = {
  required: [],
  optional: ['a_seat'],
  unsupportedRequired: [],
};
const SHINKANSEN_PRODUCTS: ServiceFareProducts = {
  required: [['limited_express_non_reserved', 'limited_express_reserved']],
  optional: [],
  unsupportedRequired: [],
};
const KEIHAN_PRODUCTS: ServiceFareProducts = {
  required: [],
  optional: ['premium_car'],
  unsupportedRequired: [],
};

const KYOTO_COMPLEX = 'sk:complex:kansai:kyoto' as SkId<'complex'>;
const UMEDA_COMPLEX = 'sk:complex:kansai:osaka-umeda' as SkId<'complex'>;

export const IDS = {
  hankyu: 'itin-0a1b2c3d4e5f6071',
  jrSubway: 'itin-1b2c3d4e5f607182',
  keihan: 'itin-2c3d4e5f60718293',
  shinkansen: 'itin-3d4e5f60718293a4',
  umedaTransfer: 'itin-4e5f60718293a4b5',
} as const;

const hankyuRide = (from: SkId<'station'>, id = 'r0') =>
  ride({
    id,
    service: 'hankyu-ltd-exp',
    category: '特急',
    operator: 'hankyu',
    line: 'hankyu-kyoto',
    from,
    to: STATIONS.kawaramachi,
    minutes: 43,
    headway: [10, 10],
    products: HANKYU_PRODUCTS,
  });

const hankyuFare = (legId: string, from: SkId<'station'>, privace: boolean) => (id: string) =>
  itineraryFare(id, [
    base('base:hankyu', [legId], 'hankyu', from, STATIONS.kawaramachi, 410, L.hankyu, RULES.hankyu),
    ...(privace
      ? [
          extra(
            legId,
            'privace',
            'hankyu',
            from,
            STATIONS.kawaramachi,
            500,
            L.privace,
            RULES.privace,
          ),
        ]
      : []),
  ]);

const subwayRide = (id: string) =>
  ride({
    id,
    service: 'karasuma-local',
    category: '普通',
    operator: 'kyoto-subway',
    line: 'kyoto-subway-karasuma',
    from: STATIONS.subwayKyoto,
    to: STATIONS.subwayShijo,
    minutes: 4,
    headway: [4, 8],
  });

const kyotoJrToSubway = (id: string) =>
  transfer({
    id,
    from: STATIONS.jrKyoto,
    to: STATIONS.subwayKyoto,
    complexId: KYOTO_COMPLEX,
    gateType: 'out_of_gate',
    gatePasses: 2,
    levelChanges: 2,
    stepFree: true,
    basis: 'hub-profile',
    allowance: 11,
    preview: {
      hub: 'kyoto',
      fromPlaceId: pl('kyoto:jr-west-platform-4-5'),
      toPlaceId: pl('kyoto:subway-platform'),
      stepFree: true,
    },
  });

const shijoDiffers = (legId: string) =>
  warn(
    'endpoint-differs',
    [legId],
    names(
      '到达地铁四条站，不是四条河原町（演示）',
      '地下鉄四条駅に到着します（四条河原町ではありません・デモ）',
      'Arrives at Shijo (subway), not Shijo-Kawaramachi (demo)',
    ),
  );

const jrSubwayFare = (aSeat: boolean, from: SkId<'station'>) => (id: string) =>
  itineraryFare(id, [
    base('base:jr', ['r0'], 'jr-west', from, STATIONS.jrKyoto, 570, L.jr, RULES.jr),
    ...(aSeat
      ? [extra('r0', 'a_seat', 'jr-west', from, STATIONS.jrKyoto, 840, L.aSeat, RULES.aSeat)]
      : []),
    base(
      'base:kyoto-subway',
      ['r1'],
      'kyoto-subway',
      STATIONS.subwayKyoto,
      STATIONS.subwayShijo,
      220,
      L.subway,
      RULES.subway,
    ),
  ]);

const keihanFare = (premium: boolean) => (id: string) =>
  itineraryFare(id, [
    base(
      'base:osaka-metro',
      ['r0'],
      'osaka-metro',
      STATIONS.metroUmeda,
      STATIONS.metroYodoyabashi,
      240,
      L.metro,
      RULES.metro,
    ),
    component({
      id: 'base:keihan',
      kind: 'base_fare',
      legIds: ['r1'],
      operator: 'keihan',
      from: STATIONS.keihanYodoyabashi,
      to: STATIONS.gionShijo,
      label: L.keihan,
      status: 'MISSING_DATA',
      yen: null,
      reason: 'Demo: the Keihan tariff is not loaded.',
      rule: RULES.keihan,
    }),
    ...(premium
      ? [
          component({
            id: 'surcharge:r1:premium_car',
            kind: 'surcharge',
            legIds: ['r1'],
            operator: 'keihan',
            from: STATIONS.keihanYodoyabashi,
            to: STATIONS.gionShijo,
            surcharge: 'premium_car',
            label: L.premium,
            status: 'MISSING_DATA',
            yen: null,
            reason: 'Demo: the Premium Car fee is not loaded.',
            rule: RULES.premium,
          }),
        ]
      : []),
  ]);

const shinkansenFare = (reserved: boolean) => (id: string) =>
  itineraryFare(id, [
    base(
      'base:jr',
      ['r0', 'r1'],
      'jr-west',
      STATIONS.jrOsaka,
      STATIONS.centralKyoto,
      570,
      L.jr,
      RULES.jr,
    ),
    reserved
      ? extra(
          'r1',
          'limited_express_reserved',
          'jr-central',
          STATIONS.centralShinOsaka,
          STATIONS.centralKyoto,
          1290,
          L.reserved,
          RULES.express,
        )
      : extra(
          'r1',
          'limited_express_non_reserved',
          'jr-central',
          STATIONS.centralShinOsaka,
          STATIONS.centralKyoto,
          870,
          L.nonReserved,
          RULES.express,
        ),
    base(
      'base:kyoto-subway',
      ['r2'],
      'kyoto-subway',
      STATIONS.subwayKyoto,
      STATIONS.subwayShijo,
      220,
      L.subway,
      RULES.subway,
    ),
  ]);

const ITIN_HANKYU = itinerary({
  id: IDS.hankyu,
  legs: [hankyuRide(STATIONS.hankyuUmeda)],
  fare: hankyuFare('r0', STATIONS.hankyuUmeda, false),
});

const ITIN_JR_SUBWAY = itinerary({
  id: IDS.jrSubway,
  legs: [
    ride({
      id: 'r0',
      service: 'jr-special-rapid',
      category: '新快速',
      operator: 'jr-west',
      line: 'jr-west-kyoto',
      from: STATIONS.jrOsaka,
      to: STATIONS.jrKyoto,
      minutes: 29,
      headway: [15, 15],
      products: SPECIAL_RAPID_PRODUCTS,
    }),
    kyotoJrToSubway('t0'),
    subwayRide('r1'),
  ],
  warnings: [shijoDiffers('r1')],
  fare: jrSubwayFare(false, STATIONS.jrOsaka),
});

const ITIN_KEIHAN = itinerary({
  id: IDS.keihan,
  legs: [
    ride({
      id: 'r0',
      service: 'midosuji-local',
      category: '普通',
      operator: 'osaka-metro',
      line: 'osaka-metro-midosuji',
      from: STATIONS.metroUmeda,
      to: STATIONS.metroYodoyabashi,
      minutes: 3,
      headway: [3, 4],
    }),
    transfer({
      id: 't0',
      from: STATIONS.metroYodoyabashi,
      to: STATIONS.keihanYodoyabashi,
      complexId: null,
      gateType: 'unknown',
      gatePasses: null,
      levelChanges: null,
      stepFree: null,
      basis: 'default',
      allowance: 12,
    }),
    ride({
      id: 'r1',
      service: 'keihan-ltd-exp',
      category: '特急',
      operator: 'keihan',
      line: 'keihan-main',
      from: STATIONS.keihanYodoyabashi,
      to: STATIONS.gionShijo,
      minutes: 50,
      headway: [10, 10],
      products: KEIHAN_PRODUCTS,
    }),
  ],
  warnings: [
    warn(
      'step-free-unverified',
      ['t0'],
      names(
        '淀屋桥换乘的无台阶信息未核实',
        '淀屋橋での乗換の段差情報は未確認です',
        'Step-free access at Yodoyabashi is unverified',
      ),
    ),
    warn(
      'fare-unavailable',
      [],
      names(
        '京阪段运价缺失，方案总价无法确定',
        '京阪区間の運賃がなく、合計を確定できません',
        'The Keihan fare is missing, so the total cannot be determined',
      ),
    ),
  ],
  fare: keihanFare(false),
});

const ITIN_SHINKANSEN = itinerary({
  id: IDS.shinkansen,
  legs: [
    ride({
      id: 'r0',
      service: 'jr-kyoto-local',
      category: '普通',
      operator: 'jr-west',
      line: 'jr-west-kyoto',
      from: STATIONS.jrOsaka,
      to: STATIONS.jrShinOsaka,
      minutes: 4,
      headway: [5, 10],
    }),
    transfer({
      id: 't0',
      from: STATIONS.jrShinOsaka,
      to: STATIONS.centralShinOsaka,
      complexId: null,
      gateType: 'in_gate',
      gatePasses: 1,
      levelChanges: null,
      stepFree: null,
      basis: 'interchange',
      allowance: 6,
    }),
    ride({
      id: 'r1',
      service: 'shinkansen-hikari',
      category: 'ひかり',
      operator: 'jr-central',
      line: 'jr-central-tokaido-shinkansen',
      from: STATIONS.centralShinOsaka,
      to: STATIONS.centralKyoto,
      minutes: 14,
      headway: [10, 20],
      products: SHINKANSEN_PRODUCTS,
    }),
    transfer({
      id: 't1',
      from: STATIONS.centralKyoto,
      to: STATIONS.subwayKyoto,
      complexId: KYOTO_COMPLEX,
      gateType: 'out_of_gate',
      gatePasses: 2,
      levelChanges: 4,
      stepFree: true,
      basis: 'hub-profile',
      allowance: 15,
      preview: {
        hub: 'kyoto',
        fromPlaceId: pl('kyoto:shinkansen-platform-13-14'),
        toPlaceId: pl('kyoto:subway-platform'),
        stepFree: true,
      },
    }),
    subwayRide('r2'),
  ],
  warnings: [
    shijoDiffers('r2'),
    warn(
      'step-free-unverified',
      ['t0'],
      names(
        '新大阪换乘的无台阶信息未核实',
        '新大阪での乗換の段差情報は未確認です',
        'Step-free access at Shin-Osaka is unverified',
      ),
    ),
  ],
  fare: shinkansenFare(false),
});

const ITIN_UMEDA = itinerary({
  id: IDS.umedaTransfer,
  legs: [
    ride({
      id: 'r0',
      service: 'jr-kyoto-local',
      category: '普通',
      operator: 'jr-west',
      line: 'jr-west-kyoto',
      from: STATIONS.jrShinOsaka,
      to: STATIONS.jrOsaka,
      minutes: 4,
      headway: [5, 10],
    }),
    transfer({
      id: 't0',
      from: STATIONS.jrOsaka,
      to: STATIONS.hankyuUmeda,
      complexId: UMEDA_COMPLEX,
      gateType: 'out_of_gate',
      gatePasses: 2,
      levelChanges: 5,
      stepFree: true,
      basis: 'hub-profile',
      allowance: 17,
      preview: {
        hub: 'umeda',
        fromPlaceId: pl('umeda:jr-7-8'),
        toPlaceId: pl('umeda:hk-1'),
        stepFree: true,
      },
    }),
    hankyuRide(STATIONS.hankyuUmeda, 'r1'),
  ],
  fare: (id) =>
    itineraryFare(id, [
      base(
        'base:jr',
        ['r0'],
        'jr-west',
        STATIONS.jrShinOsaka,
        STATIONS.jrOsaka,
        170,
        L.jr,
        RULES.jr,
      ),
      base(
        'base:hankyu',
        ['r1'],
        'hankyu',
        STATIONS.hankyuUmeda,
        STATIONS.kawaramachi,
        410,
        L.hankyu,
        RULES.hankyu,
      ),
    ]),
});

const quoteRequest = (
  from: SkId<'station'>,
  to: SkId<'station'>,
  surchargeType?: SurchargeType,
): FareQuoteRequest => ({
  originStationId: from,
  destinationStationId: to,
  travelDate: DEMO_TRAVEL_DATE,
  ticketType: 'ic_card',
  ...(surchargeType === undefined ? {} : { surchargeType }),
});

export const DEMO_ROUTE_SCENARIO: RouteScenario = {
  region: 'kansai',
  networkVersion: 'demo-network-1',
  areas: DEMO_AREAS,
  plans: [
    {
      origin: AREAS.umeda,
      destination: AREAS.shijo,
      itineraries: [ITIN_JR_SUBWAY, ITIN_HANKYU, ITIN_KEIHAN, ITIN_SHINKANSEN],
      expandedOriginIds: [STATIONS.jrOsaka, STATIONS.hankyuUmeda, STATIONS.metroUmeda],
      expandedDestinationIds: [STATIONS.kawaramachi, STATIONS.gionShijo, STATIONS.subwayShijo],
    },
    {
      origin: STATIONS.jrShinOsaka,
      destination: STATIONS.kawaramachi,
      itineraries: [ITIN_UMEDA],
      expandedOriginIds: [STATIONS.jrShinOsaka],
      expandedDestinationIds: [STATIONS.kawaramachi],
    },
  ],
  fares: [
    {
      itineraryId: IDS.hankyu,
      surcharges: {},
      fare: hankyuFare('r0', STATIONS.hankyuUmeda, false)(IDS.hankyu),
    },
    {
      itineraryId: IDS.hankyu,
      surcharges: { r0: ['privace'] },
      fare: hankyuFare('r0', STATIONS.hankyuUmeda, true)(IDS.hankyu),
    },
    {
      itineraryId: IDS.jrSubway,
      surcharges: {},
      fare: jrSubwayFare(false, STATIONS.jrOsaka)(IDS.jrSubway),
    },
    {
      itineraryId: IDS.jrSubway,
      surcharges: { r0: ['a_seat'] },
      fare: jrSubwayFare(true, STATIONS.jrOsaka)(IDS.jrSubway),
    },
    { itineraryId: IDS.keihan, surcharges: {}, fare: keihanFare(false)(IDS.keihan) },
    {
      itineraryId: IDS.keihan,
      surcharges: { r1: ['premium_car'] },
      fare: keihanFare(true)(IDS.keihan),
    },
    {
      itineraryId: IDS.shinkansen,
      surcharges: { r1: ['limited_express_non_reserved'] },
      fare: shinkansenFare(false)(IDS.shinkansen),
    },
    {
      itineraryId: IDS.shinkansen,
      surcharges: { r1: ['limited_express_reserved'] },
      fare: shinkansenFare(true)(IDS.shinkansen),
    },
  ],
  quotes: [
    {
      originStationId: STATIONS.hankyuUmeda,
      destinationStationId: STATIONS.kawaramachi,
      surchargeType: 'none',
      quote: demoQuote({
        slug: 'hankyu-umeda-kawaramachi',
        request: quoteRequest(STATIONS.hankyuUmeda, STATIONS.kawaramachi),
        status: 'OK',
        reason: 'Demo tariff applied.',
        items: [
          { label: 'Hankyu base fare (demo)', kind: 'base_fare', operator: 'hankyu', yen: 410 },
        ],
        rule: RULES.hankyu,
      }),
    },
    {
      originStationId: STATIONS.hankyuUmeda,
      destinationStationId: STATIONS.kawaramachi,
      surchargeType: 'privace',
      quote: demoQuote({
        slug: 'hankyu-umeda-kawaramachi-privace',
        request: quoteRequest(STATIONS.hankyuUmeda, STATIONS.kawaramachi, 'privace'),
        status: 'OK',
        reason: 'Demo tariff applied.',
        items: [
          { label: 'Hankyu base fare (demo)', kind: 'base_fare', operator: 'hankyu', yen: 410 },
          { label: 'PRiVACE seat fee (demo)', kind: 'surcharge', operator: 'hankyu', yen: 500 },
        ],
        rule: RULES.privace,
      }),
    },
    {
      originStationId: STATIONS.jrOsaka,
      destinationStationId: STATIONS.jrKyoto,
      surchargeType: 'none',
      quote: demoQuote({
        slug: 'jr-osaka-kyoto',
        request: quoteRequest(STATIONS.jrOsaka, STATIONS.jrKyoto),
        status: 'OK',
        reason: 'Demo tariff applied.',
        items: [{ label: 'JR base fare (demo)', kind: 'base_fare', operator: 'jr-west', yen: 570 }],
        rule: RULES.jr,
      }),
    },
    {
      originStationId: STATIONS.keihanYodoyabashi,
      destinationStationId: STATIONS.gionShijo,
      surchargeType: 'none',
      quote: demoQuote({
        slug: 'keihan-yodoyabashi-gion-shijo',
        request: quoteRequest(STATIONS.keihanYodoyabashi, STATIONS.gionShijo),
        status: 'MISSING_DATA',
        reason: 'Demo: the Keihan tariff is not loaded.',
        rule: RULES.keihan,
      }),
    },
  ],
  latencyMs: 15,
};
