import {
  makeLocalizedNames,
  type PassPeriod,
  type PassPrice,
  type PassProductDetail,
  type PassRequirement,
  type PassSalesChannel,
  type RuleCitation,
  type SurchargeType,
} from '@senkiro/contracts';
import { nozomiSupplementAmounts } from './nozomi-supplement.ts';
import { clause, sourceIdsOf } from './sources.ts';
import {
  areaPart,
  lineSet,
  linesOf,
  type PassClause,
  type PassDefinition,
  type PassOpenPart,
  type PassTerms,
  segmentsOf,
  stationSet,
  type ThroughCorridor,
  without,
} from './terms.ts';

const VERIFIED_AT = '2026-12-23';
const ALWAYS: PassPeriod[] = [{ from: null, to: null }];
const EXPRESS_CHARGES: readonly SurchargeType[] = [
  'limited_express_non_reserved',
  'limited_express_reserved',
];

type ProductSpec = Omit<
  PassProductDetail,
  | 'id'
  | 'names'
  | 'externalIds'
  | 'provenance'
  | 'validFrom'
  | 'validTo'
  | 'validityDays'
  | 'coveredLineIds'
  | 'officialPriceYen'
> & {
  slug: string;
  names: readonly [ja: string, en: string, zh: string];
  /** The adult price shown when nothing about the purchase is known. */
  officialPriceYen?: number;
};

function definePass(spec: ProductSpec, terms: PassTerms): PassDefinition {
  const { slug, names, officialPriceYen = null, ...detail } = spec;
  const { validity } = detail;
  const [ja, en, zh] = names;
  const cited: RuleCitation[] = [
    ...detail.prices.map(({ citation }) => citation),
    ...detail.coverageRules.map(({ citation }) => citation),
    ...(detail.requirements ?? []).flat().map(({ citation }) => citation),
    terms.area,
    terms.trains,
    terms.charges,
    terms.validity,
    terms.purchase,
    ...terms.open.map((part) => part.clause),
    ...terms.corridors.map((corridor) => corridor.clause),
  ];
  return {
    product: {
      ...detail,
      id: `sk:pass:jp:${slug}`,
      externalIds: {},
      names: makeLocalizedNames({ ja, en, zh }),
      provenance: {
        sourceIds: sourceIdsOf(cited),
        dataNature: 'manual-verified',
        lastVerifiedAt: VERIFIED_AT,
      },
      validFrom: null,
      validTo: null,
      validityDays:
        validity.kind === 'consecutive_days' || validity.kind === 'flexible_days'
          ? validity.days
          : null,
      coveredLineIds: [...terms.lines],
      officialPriceYen,
    },
    terms,
  };
}

function citationOf({ ruleId, articleRef, officialUrl }: PassClause): RuleCitation {
  return { ruleId, articleRef, officialUrl };
}

function priceFor(
  amounts: readonly [adult: number | null, child: number | null],
  period: PassPeriod,
  from: PassClause,
  channel: PassPrice['channel'] = 'any',
  usageDayType: PassPrice['usageDayType'] = 'any',
): PassPrice[] {
  return (['adult', 'child'] as const).map((travellerCategory, index) => ({
    travellerCategory,
    channel,
    usageDayType,
    period,
    amountYen: amounts[index] ?? null,
    citation: citationOf(from),
  }));
}

function requirement(kind: PassRequirement['kind'], from: PassClause): PassRequirement {
  return { kind, summary: from.summary, citation: citationOf(from) };
}

const NO_TERMS = {
  startLimits: {},
  parts: [],

  open: [],
  corridors: [],
  expressSections: [],
  knownTrains: [],
  openTrains: null,
  refusedGreenCars: null,
  chargedTrains: [],
  includedCharges: new Set<SurchargeType>(),
  chargesWithoutSupplement: new Set<SurchargeType>(),
} satisfies Partial<PassTerms>;

const SHINKANSEN =
  '新幹線 のぞみ ひかり こだま みずほ さくら つばめ はやぶさ はやて やまびこ なすの こまち つばさ とき たにがわ かがやき はくたか つるぎ あさま かもめ'.split(
    ' ',
  );

const ALL_JR = [
  linesOf('jrHokkaido'),
  linesOf('jrEast'),
  linesOf('jrCentral'),
  linesOf('jrWest'),
  linesOf('jrShikoku'),
  linesOf('jrKyushu'),
].flat();

const SHINKANSEN_LINES = [
  linesOf('jrHokkaido', '北海道新幹線'),
  linesOf('jrEast', '東北新幹線 上越新幹線 北陸新幹線 jr-east-tohoku-shinkansen'),
  linesOf('jrCentral', '東海道新幹線 jr-central-tokaido-shinkansen'),
  linesOf('jrWest', '山陽新幹線 北陸新幹線 jr-west-sanyo-shinkansen'),
  linesOf('jrKyushu', '九州新幹線 西九州新幹線'),
].flat();

// ---------------------------------------------------------------------------
// 1. Japan Rail Pass
// ---------------------------------------------------------------------------

const JR_GROUP = 'sk:operator:jp:jr-group';

const jrp = {
  web: clause('japan-rail-pass.price-online', 'jrpPrices', 'Price in the official online shop.'),
  overseas: clause(
    'japan-rail-pass.price-overseas',
    'jrpPriceRevision',
    'Price at travel agencies overseas for purchases from 2026-10-01.',
  ),
  visitor: clause(
    'japan-rail-pass.temporary-visitor',
    'jrpEligibility',
    'Foreign tourists who enter Japan with the status "Temporary Visitor".',
  ),
  passport: clause(
    'japan-rail-pass.foreign-passport',
    'jrpEligibility',
    'The pass is for foreign nationals; the passport is registered to it.',
  ),
  abroad: clause(
    'japan-rail-pass.japanese-abroad',
    'jrpEligibility',
    'Japanese nationals who have lived abroad for 10 or more consecutive years, with proof; sold only by agencies overseas.',
  ),
  area: clause(
    'japan-rail-pass.scope',
    'jrpRoutes',
    'All lines of the JR companies and the Tokyo Monorail; sections of other railways cost extra.',
  ),
  trains: clause(
    'japan-rail-pass.trains',
    'jrpConditions',
    'All JR trains except Nozomi and Mizuho, which need a separate ticket.',
  ),
  nozomi: clause(
    'japan-rail-pass.nozomi-mizuho',
    'jrpNozomi',
    'Nozomi and Mizuho need the NOZOMI MIZUHO Ticket for the section ridden; it is not sold for Green Cars with an ordinary pass.',
  ),
  nozomiPrices: clause(
    'japan-rail-pass.nozomi-mizuho-price',
    'jrpNozomiPrices',
    'Price of the NOZOMI MIZUHO Ticket between two stops.',
  ),
  charges: clause(
    'japan-rail-pass.charges',
    'jrpConditions',
    'Reserved seats in the class of the pass are free. A higher class costs its own charge plus the express charge.',
  ),
  liner: clause(
    'japan-rail-pass.liner-sleeper',
    'jrpConditions',
    'Liner trains, sleeping cars and private compartments cost an extra charge.',
  ),
  validity: clause(
    'japan-rail-pass.validity',
    'jrpConditions',
    'Usable only within its period of use, taken as consecutive calendar days from the first day.',
  ),
  purchase: clause(
    'japan-rail-pass.exchange',
    'jrpOverseas',
    'An Exchange Order is turned in within three months of issue, and from one month before the first day of use.',
  ),
  aoimori: clause(
    'japan-rail-pass.aoimori',
    'jrpRoutes',
    'Aoimori Railway only between Aomori, Noheji and Hachinohe, on local and rapid trains, without getting off elsewhere.',
  ),
  ishikawa: clause(
    'japan-rail-pass.ir-ishikawa',
    'jrpRoutes',
    'IR Ishikawa Railway only for the full section Kanazawa–Tsubata, on local or limited express trains.',
  ),
  ainokaze: clause(
    'japan-rail-pass.ainokaze',
    'jrpRoutes',
    'Ainokaze Toyama Railway only for the full section Toyama–Takaoka, on local trains.',
  ),
  hapiline: clause(
    'japan-rail-pass.hapi-line',
    'jrpRoutes',
    'Hapi-Line Fukui only between Echizen-Hanando and Fukui, on local trains.',
  ),
};

function hokurikuCorridors(
  ishikawa: PassClause,
  ainokaze: PassClause,
  hapiline: PassClause,
): ThroughCorridor[] {
  return [
    {
      lines: lineSet(linesOf('irIshikawa')),
      pairs: [['金沢', '津幡']],
      stops: ['金沢', '津幡'],
      feeders: null,
      trains: 'local_or_express',
      option: null,
      clause: ishikawa,
    },
    {
      lines: lineSet(linesOf('ainokaze')),
      pairs: [['富山', '高岡']],
      stops: ['富山', '高岡'],
      feeders: null,
      trains: 'local',
      option: null,
      clause: ainokaze,
    },
    {
      lines: lineSet(linesOf('hapiline')),
      pairs: [['越前花堂', '福井']],
      stops: ['越前花堂', '福井'],
      feeders: null,
      trains: 'local',
      option: null,
      clause: hapiline,
    },
  ];
}

const AOIMORI_STOPS = ['青森', '野辺地', '八戸'] as const;
const AOIMORI_PAIRS = [
  ['青森', '八戸'],
  ['青森', '野辺地'],
  ['八戸', '野辺地'],
] as const;

const jrpBaseTerms: Omit<PassTerms, 'includedCharges' | 'chargesWithoutSupplement'> = {
  ...NO_TERMS,
  dayRule: 'after_midnight_unstated',
  startLimits: { overseas_agent: { months: 4 } },
  lines: lineSet(ALL_JR, linesOf('tokyoMonorail')),
  corridors: [
    {
      lines: lineSet(linesOf('aoimori')),
      pairs: AOIMORI_PAIRS,
      stops: AOIMORI_STOPS,
      feeders: null,
      trains: 'local',
      option: null,
      clause: jrp.aoimori,
    },
    ...hokurikuCorridors(jrp.ishikawa, jrp.ainokaze, jrp.hapiline),
  ],
  knownTrains: [
    {
      lines: lineSet(
        linesOf('jrCentral', '東海道新幹線 jr-central-tokaido-shinkansen'),
        linesOf('jrWest', '山陽新幹線 jr-west-sanyo-shinkansen'),
        linesOf('jrKyushu', '九州新幹線'),
      ),
      pattern: /のぞみ|みずほ|ひかり|こだま|さくら|つばめ/,
      clause: jrp.trains,
    },
  ],
  area: jrp.area,
  trains: jrp.trains,
  charges: jrp.charges,
  validity: jrp.validity,
  purchase: jrp.purchase,
};

/** Adult and child price of [official online, overseas agent] by class and days. */
const JRP_PRICES = {
  ordinary: {
    7: [50000, 25000, 53000, 27000],
    14: [80000, 40000, 84000, 42000],
    21: [100000, 50000, 105000, 53000],
  },
  green: {
    7: [70000, 35000, 74000, 37000],
    14: [110000, 55000, 116000, 58000],
    21: [140000, 70000, 147000, 74000],
  },
} as const;

const nozomiAmounts = nozomiSupplementAmounts();

function japanRailPass(travelClass: 'ordinary' | 'green', days: 7 | 14 | 21): PassDefinition {
  const [web, webChild, overseas, overseasChild] = JRP_PRICES[travelClass][days];
  const green = travelClass === 'green';
  return definePass(
    {
      slug: `japan-rail-pass-${travelClass}-${days}`,
      names: [
        `ジャパン・レール・パス ${green ? 'グリーン車用' : '普通車用'} ${days}日間`,
        `Japan Rail Pass (${green ? 'Green' : 'Ordinary'}) ${days} days`,
        `日本铁路通票 ${green ? '绿色车厢用' : '普通车用'} ${days} 日`,
      ],
      familyId: 'japan-rail-pass',
      travelClass,
      issuerOperatorId: JR_GROUP,
      prices: [
        ...priceFor([web, webChild], { from: '2026-04-09', to: null }, jrp.web, 'official_online'),
        ...priceFor(
          [overseas, overseasChild],
          { from: '2026-10-01', to: null },
          jrp.overseas,
          'overseas_agent',
        ),
      ],
      officialPriceYen: web,
      validity: { kind: 'consecutive_days', days },
      salesPeriods: ALWAYS,
      usagePeriods: ALWAYS,
      requirements: [
        [
          requirement('short_term_visitor', jrp.visitor),
          requirement('japanese_resident_abroad', jrp.abroad),
        ],
        [
          requirement('foreign_passport', jrp.passport),
          requirement('japanese_resident_abroad', jrp.abroad),
        ],
      ],
      includedSeatReservations: 110,
      coveredSegmentIds: [],
      excludedTrainCategories: [],
      requiresSupplementFor: green
        ? ['gran_class', 'a_seat']
        : ['green_car', 'gran_class', 'a_seat'],
      coverageRules: [
        {
          kind: 'train_supplement',
          trainCategories: ['のぞみ', 'みずほ'],
          supplement: 'special_train_ticket',
          amounts: nozomiAmounts,
          citation: citationOf(jrp.nozomiPrices),
        },
        {
          kind: 'train_supplement',
          trainCategories: ['ライナー', 'サンライズ', '寝台'],
          supplement: 'surcharge',
          amounts: [],
          citation: citationOf(jrp.liner),
        },
      ],
      termsUrl: jrp.area.officialUrl,
      rulesSummary:
        'All JR lines and the Tokyo Monorail for consecutive days. Nozomi and Mizuho need a separate ticket, other railways are extra except for four listed sections.',
    },
    {
      ...jrpBaseTerms,
      includedCharges: new Set([...EXPRESS_CHARGES, ...(green ? (['green_car'] as const) : [])]),
      chargesWithoutSupplement: new Set(green ? [] : (['green_car'] as const)),
    },
  );
}

// ---------------------------------------------------------------------------
// 2–4. JR West area passes
// ---------------------------------------------------------------------------

const JR_WEST = 'sk:operator:jp:jr-west';
const westLimits: Partial<Record<PassSalesChannel, { months: number }>> = {
  official_online: { months: 1 },
  domestic_counter: { months: 1 },
  overseas_agent: { months: 4 },
};

function westClauses(
  family: string,
  page: 'kansaiWide' | 'sanyoSanin' | 'arch',
  map: 'kansaiWideMap' | 'sanyoSaninMap' | 'archMap',
  page2: 'kansaiWideEn' | 'sanyoSaninEn' | 'arch',
  area: string,
  days: number,
) {
  return {
    price: clause(`${family}.price`, page, 'Price of the pass.'),
    passport: clause(
      `${family}.foreign-passport`,
      page2,
      'Holders of a passport issued by a foreign government; Japanese nationals cannot use it.',
    ),
    visitor: clause(
      `${family}.temporary-visitor`,
      page2,
      'Travellers who enter Japan with the status "Temporary Visitor".',
    ),
    area: clause(`${family}.area`, map, area),
    trains: clause(
      `${family}.trains`,
      page,
      'Shinkansen, limited express, rapid and local trains inside the area.',
    ),
    charges: clause(
      `${family}.charges`,
      page2,
      'Ordinary cars are included, reserved seats too. In Green Cars, GranClass and A-Seats the pass covers only the fare.',
    ),
    validity: clause(
      `${family}.validity`,
      page,
      `Valid for ${days} consecutive days, until 24:00 on the last day.`,
    ),
    purchase: clause(
      `${family}.purchase`,
      page2,
      'Sold from one month before the first day of use; an exchange order from overseas is turned in within three months.',
    ),
    open: clause(
      `${family}.area-open`,
      map,
      'The official map does not show clearly whether this section belongs to the area.',
    ),
  };
}

const kansaiMain = [...linesOf('jrWest', '関西線'), ...linesOf('jrWest', 'jr-west-yamatoji')];
const kansaiMainPart = areaPart(kansaiMain, 'kansaiMainFromTsuge', '柘植');
const kansaiMainOpen = (from: PassClause): PassOpenPart => ({
  lines: new Set(kansaiMain),
  stations: stationSet('kansaiMainKameyamaToTsuge'),
  clause: from,
});

const wide = westClauses(
  'kansai-wide',
  'kansaiWide',
  'kansaiWideMap',
  'kansaiWideEn',
  'JR lines between Okayama, Kurashiki, Yura, Tsuruga, Maibara and Shingu, plus Takamatsu; also Kyoto Tango Railway, Chizu Express and Wakayama Electric Railway.',
  5,
);
const wideWholeWest = linesOf(
  'jrWest',
  '東海道線 湖西線 北陸線 小浜線 舞鶴線 草津線 片町線 JR東西線 おおさか東線 奈良線 桜井線 和歌山線 大阪環状線 桜島線 阪和線 関西空港線 紀勢線 播但線 加古川線 福知山線 赤穂線 津山線 宇野線 本四備讃線',
);
const kansaiRegional = without(
  linesOf('jrWest').filter((id) => id.includes(':kansai:')),
  linesOf('jrWest', 'jr-west-yamatoji'),
);

const kansaiWide = definePass(
  {
    slug: 'kansai-wide-area-pass-5',
    names: [
      '関西ワイドエリアパス 5日間',
      'Kansai WIDE Area Pass 5 days',
      '关西广域铁路周游券 5 日',
    ],
    familyId: 'kansai-wide-area-pass',
    travelClass: 'ordinary',
    issuerOperatorId: JR_WEST,
    prices: priceFor([12000, 6000], { from: '2025-12-01', to: null }, wide.price),
    officialPriceYen: 12000,
    validity: { kind: 'consecutive_days', days: 5 },
    salesPeriods: ALWAYS,
    usagePeriods: ALWAYS,
    requirements: [
      [requirement('foreign_passport', wide.passport)],
      [requirement('short_term_visitor', wide.visitor)],
    ],
    includedSeatReservations: 'unlimited',
    coveredSegmentIds: segmentsOf('yamatojiToTsuge'),
    excludedTrainCategories: ['サンライズ'],
    requiresSupplementFor: ['green_car', 'gran_class', 'a_seat'],
    coverageRules: [],
    termsUrl: wide.price.officialUrl,
    rulesSummary:
      'Sanyo Shinkansen only between Shin-Osaka and Okayama, Nozomi and Mizuho included. The Tokaido Shinkansen and everything west of Okayama and Kurashiki are outside.',
  },
  {
    ...NO_TERMS,
    dayRule: 'midnight',
    startLimits: westLimits,
    lines: lineSet(
      wideWholeWest,
      kansaiRegional,
      linesOf('jrShikoku', '本四備讃線'),
      linesOf('tango'),
      linesOf('chizu'),
      linesOf('wakayamaElectric'),
    ),
    parts: [
      areaPart(linesOf('jrWest', '山陽新幹線'), 'sanyoShinkansenToOkayama', '岡山'),
      areaPart(linesOf('jrWest', '山陽線'), 'sanyoToKurashiki', '倉敷'),
      areaPart(linesOf('jrWest', '山陰線'), 'saninToYura', '由良'),
      areaPart(linesOf('jrWest', '姫新線'), 'kishinToTsuyama', '津山'),
      areaPart(linesOf('jrWest', '因美線'), 'inbiToChizu', '智頭'),
      areaPart(linesOf('jrShikoku', '予讃線'), 'yosanTakamatsuToUtazu', '宇多津'),
      kansaiMainPart,
    ],
    open: [
      kansaiMainOpen(wide.open),
      {
        lines: lineSet(linesOf('jrWest', '伯備線')),
        stations: stationSet('hakubiKurashikiToSoja'),
        clause: wide.open,
      },
      { lines: lineSet(linesOf('jrWest', '吉備線')), stations: null, clause: wide.open },
    ],
    includedCharges: new Set(EXPRESS_CHARGES),
    area: wide.area,
    trains: wide.trains,
    charges: wide.charges,
    validity: wide.validity,
    purchase: wide.purchase,
  },
);

const sanin = westClauses(
  'sanyo-sanin',
  'sanyoSanin',
  'sanyoSaninMap',
  'sanyoSaninEn',
  'JR West lines between Shin-Osaka, Hakata, Shimonoseki, Tsuruga and Wakayama, plus Takamatsu; also Kyoto Tango Railway and Chizu Express.',
  7,
);

const sanyoSanin = definePass(
  {
    slug: 'sanyo-sanin-area-pass-7',
    names: [
      '山陽・山陰エリアパス 7日間',
      "Sanyo-San'in Area Pass 7 days",
      '山阳＆山阴地区铁路周游券 7 日',
    ],
    familyId: 'sanyo-sanin-area-pass',
    travelClass: 'ordinary',
    issuerOperatorId: JR_WEST,
    prices: priceFor([23000, 11500], { from: '2023-10-01', to: null }, sanin.price),
    officialPriceYen: 23000,
    validity: { kind: 'consecutive_days', days: 7 },
    salesPeriods: ALWAYS,
    usagePeriods: ALWAYS,
    requirements: [
      [requirement('foreign_passport', sanin.passport)],
      [requirement('short_term_visitor', sanin.visitor)],
    ],
    includedSeatReservations: 'unlimited',
    coveredSegmentIds: segmentsOf('yamatojiToTsuge'),
    excludedTrainCategories: [],
    requiresSupplementFor: ['green_car', 'gran_class', 'a_seat'],
    coverageRules: [],
    termsUrl: sanin.price.officialUrl,
    rulesSummary:
      'The whole Sanyo Shinkansen, Nozomi and Mizuho included. The Tokaido and Kyushu Shinkansen and the coast south of Wakayama are outside.',
  },
  {
    ...NO_TERMS,
    dayRule: 'midnight',
    startLimits: westLimits,
    lines: lineSet(
      without(wideWholeWest, linesOf('jrWest', '紀勢線')),
      linesOf(
        'jrWest',
        '山陽新幹線 山陽線 山陰線 境線 伯備線 吉備線 芸備線 木次線 福塩線 可部線 呉線 岩徳線 山口線 宇部線 小野田線 美祢線 姫新線 因美線',
      ),
      kansaiRegional,
      linesOf('jrShikoku', '本四備讃線'),
      linesOf('tango'),
      linesOf('chizu'),
    ),
    parts: [
      areaPart(linesOf('jrShikoku', '予讃線'), 'yosanTakamatsuToUtazu', '宇多津'),
      areaPart(linesOf('jrWest', '紀勢線'), 'kiseiInWakayama', '和歌山'),
      kansaiMainPart,
    ],
    open: [
      kansaiMainOpen(sanin.open),
      { lines: lineSet(linesOf('jrWest', '博多南線')), stations: null, clause: sanin.open },
    ],
    openTrains: /サンライズ/,
    includedCharges: new Set(EXPRESS_CHARGES),
    area: sanin.area,
    trains: sanin.trains,
    charges: sanin.charges,
    validity: sanin.validity,
    purchase: sanin.purchase,
  },
);

const archClauses = {
  ...westClauses(
    'hokuriku-arch',
    'arch',
    'archMap',
    'arch',
    'Hokuriku Shinkansen Tsuruga–Tokyo and the JR lines drawn on the map around Kansai, Hokuriku, Shinshu and Tokyo, plus the Tokyo Monorail.',
    7,
  ),
  price: clause(
    'hokuriku-arch.price',
    'archRevision',
    'Price of the pass for sales from 2026-03-14.',
  ),
  hayabusa: clause(
    'hokuriku-arch.hayabusa-komachi',
    'arch',
    'Hayabusa and Komachi need a separate limited express ticket.',
  ),
  ishikawa: clause(
    'hokuriku-arch.ir-ishikawa',
    'arch',
    'IR Ishikawa Railway only for the full section Kanazawa–Tsubata, on local or limited express trains.',
  ),
  ainokaze: clause(
    'hokuriku-arch.ainokaze',
    'arch',
    'Ainokaze Toyama Railway only for the full section Toyama–Takaoka, on local trains.',
  ),
  hapiline: clause(
    'hokuriku-arch.hapi-line',
    'arch',
    'Hapi-Line Fukui only between Echizen-Hanando and Fukui, on local trains.',
  ),
};

const hokurikuArch = definePass(
  {
    slug: 'hokuriku-arch-pass-7',
    names: ['北陸アーチパス 7日間', 'Hokuriku Arch Pass 7 days', '北陆拱型铁路周游券 7 日'],
    familyId: 'hokuriku-arch-pass',
    travelClass: 'ordinary',
    issuerOperatorId: JR_WEST,
    prices: [
      ...priceFor([30000, null], { from: null, to: '2026-03-13' }, archClauses.price),
      ...priceFor([35000, 17500], { from: '2026-03-14', to: null }, archClauses.price),
    ],
    officialPriceYen: 35000,
    validity: { kind: 'consecutive_days', days: 7 },
    salesPeriods: ALWAYS,
    usagePeriods: ALWAYS,
    requirements: [
      [requirement('foreign_passport', archClauses.passport)],
      [requirement('short_term_visitor', archClauses.visitor)],
    ],
    includedSeatReservations: 'unlimited',
    coveredSegmentIds: segmentsOf(
      'yamatojiToTsuge',
      'kobeToMaiko',
      'takarazukaToSanda',
      'saganoToAyabe',
      'hanwaToHineno',
      'tokaidoToOfuna',
    ),
    excludedTrainCategories: [],
    requiresSupplementFor: ['green_car', 'gran_class', 'a_seat'],
    coverageRules: [
      {
        kind: 'train_supplement',
        trainCategories: ['はやぶさ', 'こまち'],
        supplement: 'surcharge',
        amounts: [],
        citation: citationOf(archClauses.hayabusa),
      },
    ],
    termsUrl: archClauses.trains.officialUrl,
    rulesSummary:
      'Kansai and Tokyo by way of Hokuriku. The Tokaido and Sanyo Shinkansen are outside; other railways count only on three listed sections.',
  },
  {
    ...NO_TERMS,
    dayRule: 'midnight',
    startLimits: { overseas_agent: { months: 4 }, official_online: { months: 1 } },
    lines: lineSet(
      linesOf(
        'jrWest',
        '北陸新幹線 七尾線 氷見線 城端線 高山線 大糸線 越美北線 舞鶴線 小浜線 湖西線 北陸線 東海道線 草津線 片町線 JR東西線 おおさか東線 奈良線 大阪環状線 桜島線 関西空港線 jr-west-tozai jr-west-loop jr-west-kyoto jr-west-biwako jr-west-east jr-west-nara jr-west-kosei jr-west-katamachi jr-west-yumesaki jr-west-kansai-airport',
      ),
      linesOf(
        'jrEast',
        '北陸新幹線 高崎線 八高線 川越線 青梅線 五日市線 武蔵野線 南武線 鶴見線 横浜線 根岸線 横須賀線 山手線 赤羽線 京葉線 小海線 大糸線 篠ノ井線 jr-east-yamanote jr-east-chuo jr-east-tokaido-hinkaku jr-east-tohoku jr-east-tohoku-oku jr-east-tohoku-saikyo jr-east-akabane jr-east-sobu jr-east-hachiko jr-east-joban jr-east-tohoku-shinkansen',
      ),
      linesOf('tokyoMonorail'),
    ),
    parts: [
      kansaiMainPart,
      areaPart(linesOf('jrWest', '山陽線 jr-west-kobe'), 'osakaToMaiko', '舞子'),
      areaPart(linesOf('jrWest', '福知山線 jr-west-takarazuka'), 'fukuchiyamaToSanda', '三田'),
      areaPart(linesOf('jrWest', '山陰線 jr-west-sagano'), 'saninToAyabe', '綾部'),
      areaPart(linesOf('jrWest', '阪和線 jr-west-hanwa'), 'hanwaToHineno', '日根野'),
      areaPart(linesOf('jrEast', '東北線'), 'tohokuToOmiya', '大宮'),
      areaPart(linesOf('jrEast', '東北新幹線'), 'tohokuShinkansenToOmiya', '大宮'),
      areaPart(linesOf('jrEast', '上越新幹線'), 'joetsuShinkansenToTakasaki', '高崎'),
      areaPart(linesOf('jrEast', '東海道線 jr-east-tokaido'), 'tokaidoToOfuna', '大船'),
      areaPart(linesOf('jrEast', '中央線'), 'chuoByMidoriko', '岡谷 塩尻'),
      areaPart(linesOf('jrEast', '総武線'), 'sobuToSakura', '佐倉'),
      areaPart(linesOf('jrEast', '成田線'), 'naritaToAirport', '佐倉 成田'),
      areaPart(linesOf('jrEast', '常磐線'), 'jobanToToride', '取手'),
      areaPart(linesOf('jrEast', '信越線'), 'shinetsuInNagano', '篠ノ井 長野'),
      areaPart(linesOf('jrEast', '外房線'), 'sotoboSogaToChiba', '蘇我'),
    ],
    open: [
      kansaiMainOpen(archClauses.open),
      {
        lines: lineSet(linesOf('jrEast', '中央線')),
        stations: stationSet('chuoTatsunoBranch'),
        clause: archClauses.open,
      },
      {
        lines: lineSet(linesOf('noto')),
        stations: stationSet('notoSharedTrack'),
        clause: archClauses.open,
      },
    ],
    openTrains: /サンライズ/,
    corridors: hokurikuCorridors(archClauses.ishikawa, archClauses.ainokaze, archClauses.hapiline),
    includedCharges: new Set(EXPRESS_CHARGES),
    area: archClauses.area,
    trains: archClauses.trains,
    charges: archClauses.charges,
    validity: archClauses.validity,
    purchase: archClauses.purchase,
  },
);

// ---------------------------------------------------------------------------
// 5. KANSAI RAILWAY PASS LITE
// ---------------------------------------------------------------------------

const lite = {
  price: clause('krp-lite.price', 'lite', 'Price of the pass; no child price is published.'),
  area: clause(
    'krp-lite.area',
    'liteMap',
    'The metro and private railways on the area map. JR, Kyoto City Subway, Randen, the Keihan Otsu lines and buses are not covered.',
  ),
  trains: clause(
    'krp-lite.trains',
    'lite',
    'Trains of the covered railways; express trains with reserved seats cost extra.',
  ),
  charges: clause(
    'krp-lite.reserved-express',
    'lite',
    'Reserved-seat express trains of Kintetsu, Nankai, Keihan and Hankyu cost an additional fee.',
  ),
  validity: clause(
    'krp-lite.day',
    'lite',
    'Consecutive days, each from 3:00 to 2:59 of the following day.',
  ),
  purchase: clause(
    'krp-lite.activation',
    'lite',
    'Valid for three months from the purchase and activated by 2027-03-31.',
  ),
  open: clause(
    'krp-lite.area-open',
    'liteMap',
    'The area map does not name the far end of this section.',
  ),
};

function railwayPassLite(days: 2 | 3): PassDefinition {
  const lastDay = days === 2 ? '2027-04-01' : '2027-04-02';
  return definePass(
    {
      slug: `kansai-railway-pass-lite-${days}`,
      names: [
        `KANSAI RAILWAY PASS LITE ${days}日券`,
        `KANSAI RAILWAY PASS LITE ${days} days`,
        `KANSAI RAILWAY PASS LITE ${days} 日券`,
      ],
      familyId: 'kansai-railway-pass-lite',
      travelClass: 'ordinary',
      issuerOperatorId: 'sk:operator:jp:surutto-kansai',
      prices: priceFor(
        [days === 2 ? 5200 : 6500, null],
        { from: '2026-10-01', to: '2027-03-31' },
        lite.price,
      ),
      officialPriceYen: days === 2 ? 5200 : 6500,
      validity: { kind: 'consecutive_days', days },
      salesPeriods: [{ from: '2026-10-01', to: '2027-03-31' }],
      usagePeriods: [{ from: '2026-10-01', to: lastDay }],
      requirements: null,
      includedSeatReservations: 0,
      coveredSegmentIds: segmentsOf('kintetsuOsakaToAoyamacho'),
      excludedTrainCategories: [],
      requiresSupplementFor: [
        'privace',
        'premium_car',
        'kintetsu_limited_express',
        'hinotori',
        'hinotori_regular',
        'hinotori_premium',
        'limited_express_reserved',
      ],
      coverageRules: [],
      termsUrl: lite.price.officialUrl,
      rulesSummary:
        'Private railways and metros around Osaka, Kobe, Nara, Wakayama and Koyasan. JR, Kyoto City Subway, Randen, the Keihan Otsu lines and buses are outside.',
    },
    {
      ...NO_TERMS,
      dayRule: 'three_am',
      startLimits: { any: { months: 3 } },
      lines: lineSet(
        linesOf('osakaMetro'),
        linesOf('hankyu'),
        linesOf('hanshin'),
        without(
          linesOf('keihan'),
          linesOf('keihan', '京津線 石山坂本線 keihan-keishin keihan-ishiyama-sakamoto'),
        ),
        linesOf(
          'kintetsu',
          '難波線 奈良線 京都線 橿原線 天理線 田原本線 生駒線 けいはんな線 信貴線 南大阪線 道明寺線 長野線 御所線 吉野線 生駒鋼索線 kintetsu-ikoma kintetsu-kashihara kintetsu-keihanna kintetsu-kyoto kintetsu-minamiosaka kintetsu-namba kintetsu-nara kintetsu-shigi kintetsu-tenri',
        ),
        linesOf('nankai'),
        linesOf('kansaiOthers'),
      ),
      parts: [
        areaPart(
          linesOf('kintetsu', '大阪線 kintetsu-osaka'),
          'kintetsuOsakaToAoyamacho',
          '青山町',
        ),
      ],
      open: [
        {
          lines: lineSet(linesOf('kintetsu', '西信貴鋼索線')),
          stations: null,
          clause: lite.open,
        },
      ],
      chargedTrains: [
        {
          operatorIds: new Set(['sk:operator:jp:kintetsu']),
          pattern:
            /特急|ひのとり|しまかぜ|アーバンライナー|さくらライナー|伊勢志摩ライナー|あをによし/,
          clause: lite.charges,
        },
        {
          operatorIds: new Set(['sk:operator:jp:ksj-9747cdeabe']),
          pattern: /^(?!.*サザン).*(特急|ラピート|こうや|りんかん|ライナー)/,
          clause: lite.charges,
        },
        {
          operatorIds: new Set(['sk:operator:jp:keihan']),
          pattern: /ライナー/,
          clause: lite.charges,
        },
      ],
      area: lite.area,
      trains: lite.trains,
      charges: lite.charges,
      validity: lite.validity,
      purchase: lite.purchase,
    },
  );
}

// ---------------------------------------------------------------------------
// 6. Tokyo Subway Ticket
// ---------------------------------------------------------------------------

const subway = {
  price: clause('tokyo-subway.price', 'subway', 'Price for sales from 2026-03-14.'),
  oldPrice: clause('tokyo-subway.old-price', 'subway', 'Price for sales until 2026-03-13.'),
  visitor: clause(
    'tokyo-subway.overseas-visitor',
    'subwayBuyers',
    'Visitors from overseas; the passport is checked for a short-term stay.',
  ),
  domestic: clause(
    'tokyo-subway.domestic-visitor',
    'subwayBuyers',
    'Visitors from Japan who live outside Tokyo, Kanagawa, Saitama, Chiba, Ibaraki, Tochigi, Gunma and Yamanashi.',
  ),
  area: clause(
    'tokyo-subway.area',
    'subwayQr',
    'All lines of Tokyo Metro and the Toei Subway. Other railways, also with through trains, need another ticket.',
  ),
  validity: clause(
    'tokyo-subway.hours',
    'subwayQr',
    'Runs for its number of hours from the first entry through a gate, not by calendar day.',
  ),
  purchase: clause(
    'tokyo-subway.start',
    'subwayQr',
    'The QR ticket is first used within 90 days of the purchase.',
  ),
  charges: clause(
    'tokyo-subway.reserved-trains',
    'subwayQr',
    'The ticket covers the fare only; trains with a seat charge cost extra.',
  ),
};

const SUBWAY_PRICES = {
  24: [1000, 500, 800],
  48: [1500, 750, 1200],
  72: [2000, 1000, 1500],
} as const;

function tokyoSubwayTicket(hours: 24 | 48 | 72): PassDefinition {
  const [adult, child, before] = SUBWAY_PRICES[hours];
  return definePass(
    {
      slug: `tokyo-subway-ticket-${hours}h`,
      names: [
        `Tokyo Subway Ticket ${hours}時間券`,
        `Tokyo Subway Ticket ${hours} hours`,
        `东京地铁通票 ${hours} 小时`,
      ],
      familyId: 'tokyo-subway-ticket',
      travelClass: 'ordinary',
      issuerOperatorId: 'sk:operator:jp:tokyo-metro',
      prices: [
        ...priceFor([before, null], { from: null, to: '2026-03-13' }, subway.oldPrice),
        ...priceFor([adult, child], { from: '2026-03-14', to: null }, subway.price),
      ],
      officialPriceYen: adult,
      validity: { kind: 'consecutive_hours', hours },
      salesPeriods: ALWAYS,
      usagePeriods: ALWAYS,
      requirements: [
        [requirement('short_term_visitor', subway.visitor), requirement('other', subway.domestic)],
      ],
      includedSeatReservations: 0,
      coveredSegmentIds: [],
      excludedTrainCategories: [],
      requiresSupplementFor: ['limited_express_reserved'],
      coverageRules: [],
      termsUrl: subway.visitor.officialUrl,
      rulesSummary:
        'All Tokyo Metro and Toei Subway lines, counted in hours from the first gate. JR, private railways, the Toden and the Nippori-Toneri Liner are outside.',
    },
    {
      ...NO_TERMS,
      dayRule: 'after_midnight_unstated',
      startLimits: { mobile_app: { days: 90 } },
      lines: lineSet(
        linesOf('tokyoMetro'),
        linesOf('toei', '新宿線 大江戸線 浅草線 三田線'),
        linesOf('toei', 'toei-asakusa toei-mita toei-shinjuku toei-oedo'),
      ),
      chargedTrains: [
        {
          operatorIds: new Set(['sk:operator:jp:tokyo-metro', 'sk:operator:jp:toei']),
          pattern:
            /ロマンスカー|メトロはこね|メトロモーニングウェイ|メトロホームウェイ|ライナー|LINER|S-TRAIN/,
          clause: subway.charges,
        },
      ],
      area: subway.area,
      trains: subway.area,
      charges: subway.charges,
      validity: subway.validity,
      purchase: subway.purchase,
    },
  );
}

// ---------------------------------------------------------------------------
// 7. Osaka Metro Enjoy Eco Card
// ---------------------------------------------------------------------------

const eco = {
  price: clause(
    'enjoy-eco.price',
    'enjoyEco',
    'Weekdays 820 yen, Saturdays, Sundays and holidays 620 yen, children 310 yen. The days may change around New Year.',
  ),
  area: clause(
    'enjoy-eco.area',
    'enjoyEco',
    'All Osaka Metro lines except Yumeshima Station. Railways with through trains are not covered.',
  ),
  validity: clause(
    'enjoy-eco.day',
    'enjoyEco',
    'Valid only on the date that the first ticket gate prints on the card.',
  ),
  purchase: clause('enjoy-eco.purchase', 'enjoyEco', 'Can be bought in advance; no expiry date.'),
};

const osakaChuoLine = linesOf('osakaMetro', '中央線 osaka-metro-chuo');

const enjoyEco = definePass(
  {
    slug: 'osaka-metro-enjoy-eco-card',
    names: [
      '1日乗車券「エンジョイエコカード」',
      'Osaka Metro 1-Day Pass (Enjoy Eco Card)',
      '大阪地铁一日券（Enjoy Eco Card）',
    ],
    familyId: 'osaka-metro-enjoy-eco-card',
    travelClass: 'ordinary',
    issuerOperatorId: 'sk:operator:jp:osaka-metro',
    prices: [
      ...priceFor([820, 310], { from: '2023-04-01', to: null }, eco.price, 'any', 'weekday'),
      ...priceFor(
        [620, 310],
        { from: '2023-04-01', to: null },
        eco.price,
        'any',
        'saturday_holiday',
      ),
    ],
    officialPriceYen: 820,
    validity: { kind: 'consecutive_days', days: 1 },
    salesPeriods: ALWAYS,
    usagePeriods: ALWAYS,
    requirements: [],
    includedSeatReservations: 0,
    coveredSegmentIds: segmentsOf('osakaChuoToCosmosquare'),
    excludedTrainCategories: [],
    requiresSupplementFor: [],
    coverageRules: [],
    termsUrl: eco.price.officialUrl,
    rulesSummary:
      'All Osaka Metro lines for one day, except Yumeshima Station. Hankyu, Kita-Osaka Kyuko and Kintetsu are outside even on through trains.',
  },
  {
    ...NO_TERMS,
    dayRule: 'after_midnight_unstated',
    lines: lineSet(without(linesOf('osakaMetro'), osakaChuoLine)),
    parts: [areaPart(osakaChuoLine, 'osakaChuoToCosmosquare', 'コスモスクエア')],
    area: eco.area,
    trains: eco.area,
    charges: eco.area,
    validity: eco.validity,
    purchase: eco.purchase,
  },
);

// ---------------------------------------------------------------------------
// 8. Seishun 18 Ticket
// ---------------------------------------------------------------------------

const seishun = {
  price: clause('seishun-18.price', 'seishun', 'One price for adults and children.'),
  area: clause(
    'seishun-18.area',
    'seishun',
    'All JR conventional lines. Other railways are not covered except when passing through four listed sections.',
  ),
  trains: clause(
    'seishun-18.trains',
    'seishun',
    'Only local and rapid trains, in unreserved seats of ordinary cars. Shinkansen, limited express and express trains are not covered.',
  ),
  express: clause(
    'seishun-18.express-sections',
    'seishun',
    'Limited express trains may be used only for rides inside Shintoku–Shin-Yubari, Higashi-Muroran–Muroran, Aomori–Shin-Aomori, Miyazaki–Miyazaki Airport and Haiki–Sasebo.',
    '青春18きっぷ 特急・急行列車の利用特例',
  ),
  charges: clause(
    'seishun-18.charges',
    'seishun',
    'Unreserved Green Cars, reserved seats and liner tickets on local and rapid trains cost extra.',
  ),
  validity: clause(
    'seishun-18.validity',
    'seishun',
    'Consecutive days from the day chosen at the purchase; the last day includes the last train.',
  ),
  purchase: clause('seishun-18.purchase', 'seishun', 'Sold from one month before the first day.'),
  aoimori: clause(
    'seishun-18.aoimori',
    'seishun',
    'Aoimori Railway only when passing through on the same day between the Ou, Tsugaru, Ominato and Hachinohe lines.',
    '青春18きっぷ 会社線利用特例 ※1',
  ),
  toyama: clause(
    'seishun-18.ainokaze-ishikawa',
    'seishun',
    'Ainokaze Toyama and IR Ishikawa Railway only when passing through on the same day between the Takayama Line and the Himi, Johana or Nanao lines.',
    '青春18きっぷ 会社線利用特例 ※2・※3',
  ),
  hapiline: clause(
    'seishun-18.hapi-line',
    'seishun',
    'Hapi-Line Fukui only when passing through on the same day between the Obama or Hokuriku Line and the Etsumi-Hoku Line.',
    '青春18きっぷ 会社線利用特例 ※4',
  ),
  option: clause(
    'seishun-18.hokkaido-option',
    'seishunOption',
    'The option ticket adds one ride each on Shin-Aomori–Kikonai and Kikonai–Goryokaku on the same day.',
  ),
};

const seishunBase: PassTerms = {
  ...NO_TERMS,
  dayRule: 'last_train',
  startLimits: { any: { months: 1 } },
  lines: lineSet(without(ALL_JR, SHINKANSEN_LINES)),
  corridors: [
    {
      lines: lineSet(linesOf('aoimori')),
      pairs: AOIMORI_PAIRS,
      stops: AOIMORI_STOPS,
      feeders: {
        青森: lineSet(linesOf('jrEast', '奥羽線 津軽線')),
        野辺地: lineSet(linesOf('jrEast', '大湊線')),
        八戸: lineSet(linesOf('jrEast', '八戸線')),
      },
      trains: 'local',
      option: null,
      clause: seishun.aoimori,
    },
    {
      lines: lineSet(linesOf('ainokaze'), linesOf('irIshikawa')),
      pairs: [
        ['富山', '高岡'],
        ['富山', '津幡'],
      ],
      stops: ['富山', '高岡', '津幡'],
      feeders: {
        富山: lineSet(linesOf('jrWest', '高山線')),
        高岡: lineSet(linesOf('jrWest', '氷見線 城端線')),
        津幡: lineSet(linesOf('jrWest', '七尾線')),
      },
      trains: 'local',
      option: null,
      clause: seishun.toyama,
    },
    {
      lines: lineSet(linesOf('hapiline')),
      pairs: [['敦賀', '越前花堂']],
      stops: ['敦賀', '越前花堂'],
      feeders: {
        敦賀: lineSet(linesOf('jrWest', '小浜線 北陸線')),
        越前花堂: lineSet(linesOf('jrWest', '越美北線')),
      },
      trains: 'local',
      option: null,
      clause: seishun.hapiline,
    },
    {
      lines: lineSet(linesOf('jrHokkaido', '北海道新幹線')),
      pairs: [['新青森', '木古内']],
      stops: ['新青森', '木古内'],
      feeders: null,
      trains: 'any',
      option: 'first_part',
      clause: seishun.option,
    },
    {
      lines: lineSet(linesOf('isaribi')),
      pairs: [['木古内', '五稜郭']],
      stops: ['木古内', '五稜郭'],
      feeders: null,
      trains: 'local',
      option: 'second_part',
      clause: seishun.option,
    },
  ],
  expressSections: (
    [
      'sekishoShinToku',
      'muroranBranch',
      'shinAomoriToAomori',
      'miyazakiAirport',
      'haikiToSasebo',
    ] as const
  ).map((table) => ({ stations: stationSet(table), clause: seishun.express })),
  knownTrains: [{ lines: null, pattern: /普通|各停|各駅停車|快速|特快/, clause: seishun.trains }],
  refusedGreenCars: /マリンライナー/,
  area: seishun.area,
  trains: seishun.trains,
  charges: seishun.charges,
  validity: seishun.validity,
  purchase: seishun.purchase,
};

function seishun18(days: 3 | 5): PassDefinition {
  const amount = days === 3 ? 10000 : 12050;
  const sales: PassPeriod[] = [
    { from: '2026-02-13', to: days === 3 ? '2026-04-08' : '2026-04-06' },
    { from: '2026-07-03', to: days === 3 ? '2026-09-06' : '2026-09-04' },
    { from: '2026-11-27', to: days === 3 ? '2027-01-09' : '2027-01-07' },
  ];
  const [aomori] = stationSet('through', '新青森');
  const [kikonai] = stationSet('through', '木古内');
  if (aomori === undefined || kikonai === undefined) {
    throw new Error('The option ticket needs its two stations');
  }
  return definePass(
    {
      slug: `seishun-18-ticket-${days}`,
      names: [
        `青春18きっぷ ${days}日間用`,
        `Seishun 18 Ticket ${days} days`,
        `青春18车票 ${days} 日`,
      ],
      familyId: 'seishun-18-ticket',
      travelClass: 'ordinary',
      issuerOperatorId: JR_GROUP,
      prices: sales.flatMap((period) => priceFor([amount, amount], period, seishun.price)),
      officialPriceYen: amount,
      validity: { kind: 'consecutive_days', days },
      salesPeriods: sales,
      usagePeriods: [
        { from: '2026-03-01', to: '2026-04-10' },
        { from: '2026-07-18', to: '2026-09-08' },
        { from: '2026-12-11', to: '2027-01-11' },
      ],
      requirements: [],
      includedSeatReservations: 0,
      coveredSegmentIds: [],
      excludedTrainCategories: ['特急', '急行', ...SHINKANSEN],
      requiresSupplementFor: ['green_car', 'a_seat'],
      coverageRules: [
        {
          kind: 'train_supplement',
          trainCategories: ['ライナー'],
          supplement: 'surcharge',
          amounts: [],
          citation: citationOf(seishun.charges),
        },
        {
          kind: 'train_supplement',
          trainCategories: ['北海道新幹線オプション券'],
          supplement: 'option_ticket',
          amounts: (['adult', 'child'] as const).map((travellerCategory) => ({
            fromStationId: aomori,
            toStationId: kikonai,
            travellerCategory,
            amountYen: 4650,
          })),
          citation: citationOf(seishun.option),
        },
      ],
      termsUrl: seishun.price.officialUrl,
      rulesSummary:
        'Local and rapid trains of all JR companies on consecutive days inside one of three seasons. Shinkansen and limited express trains are not covered.',
    },
    seishunBase,
  );
}

/** Every product of the eight passes, in the order of the research note. */
export const PASS_DEFINITIONS: readonly PassDefinition[] = [
  ...(['ordinary', 'green'] as const).flatMap((travelClass) =>
    ([7, 14, 21] as const).map((days) => japanRailPass(travelClass, days)),
  ),
  kansaiWide,
  hokurikuArch,
  sanyoSanin,
  railwayPassLite(2),
  railwayPassLite(3),
  tokyoSubwayTicket(24),
  tokyoSubwayTicket(48),
  tokyoSubwayTicket(72),
  enjoyEco,
  seishun18(3),
  seishun18(5),
];

export const PASS_PRODUCTS: readonly PassProductDetail[] = PASS_DEFINITIONS.map(
  ({ product }) => product,
);
