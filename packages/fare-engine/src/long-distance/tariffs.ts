/**
 * JR ordinary fare tables: 旅客営業規則 Articles 77 to 84-5 and appended table 2, in force for
 * purchases from 2026-03-14. Amounts are adult one-way fares in yen.
 */
import type { LongDistanceRule } from './rules.ts';

/** `honshu` = JR Central and JR West; `osaka-urban` = Article 78. */
export type JrTariff = 'honshu' | 'osaka-urban' | 'hokkaido' | 'east' | 'shikoku' | 'kyushu';

/** What a distance consists of: trunk lines, local lines (地方交通線), or both. */
export type JrLineKind = 'trunk' | 'local' | 'mixed';

export interface JrDistance {
  kind: JrLineKind;
  /** 営業キロ, unrounded. */
  operatingKm: number;
  /**
   * 運賃計算キロ for `mixed`, 擬制キロ for `local` in Shikoku and Kyushu, unrounded; `null` when
   * the caller has no source for it. Ignored for `trunk`.
   */
  fareKm: number | null;
}

export type JrTariffResult =
  | { status: 'OK'; amountYen: number; rule: LongDistanceRule }
  | { status: 'MISSING_DATA'; amountYen: null; reason: string };

/** `[upper limit in km, rate in sen per km]`, ascending; the last limit is `Infinity`. */
type Rates = readonly (readonly [number, number])[];
/** `[upper limit in km, value]`, ascending. */
type Steps = readonly (readonly [number, number])[];
/** `[from km, to km, yen]`. */
type Specials = readonly (readonly [number, number, number])[];

const HONSHU: Rates = [
  [300, 1620],
  [600, 1285],
  [Infinity, 705],
];
const OSAKA_URBAN: Rates = [
  [300, 1550],
  [600, 1230],
];
const HOKKAIDO: Rates = [
  [200, 2116],
  [300, 1636],
  [600, 1283],
  [Infinity, 705],
];
const EAST: Rates = [
  [300, 1696],
  [600, 1345],
  [Infinity, 705],
];
const SHIKOKU: Rates = [
  [200, 1920],
  [300, 1620],
  [600, 1285],
  [Infinity, 705],
];
const KYUSHU: Rates = [
  [300, 1975],
  [600, 1285],
  [Infinity, 705],
];
const HONSHU_LOCAL: Rates = [
  [273, 1780],
  [546, 1410],
  [Infinity, 770],
];
const HOKKAIDO_LOCAL: Rates = [
  [182, 2311],
  [273, 1835],
  [546, 1402],
  [Infinity, 772],
];
const EAST_LOCAL: Rates = [
  [273, 1866],
  [546, 1480],
  [Infinity, 770],
];

/** Articles 77-2, 77-4, 77-5 and 77-7: fixed fares from 11 to 100 km. */
const HOKKAIDO_UP_TO_100: Steps = [
  [15, 360],
  [20, 470],
  [25, 580],
  [30, 680],
  [35, 800],
  [40, 920],
  [45, 1040],
  [50, 1210],
  [60, 1380],
  [70, 1590],
  [80, 1800],
  [90, 2020],
  [100, 2240],
];
const HOKKAIDO_LOCAL_UP_TO_100: Steps = [
  [15, 360],
  [20, 470],
  [23, 580],
  [28, 680],
  [32, 800],
  [37, 920],
  [41, 1040],
  [46, 1210],
  [55, 1380],
  [64, 1590],
  [73, 1800],
  [82, 2020],
  [91, 2240],
  [100, 2480],
];
const SHIKOKU_UP_TO_100: Steps = [
  [15, 330],
  [20, 430],
  [25, 530],
  [30, 630],
  [35, 740],
  [40, 850],
  [45, 980],
  [50, 1080],
  [60, 1240],
  [70, 1430],
  [80, 1640],
  [90, 1830],
  [100, 2010],
];
const KYUSHU_UP_TO_100: Steps = [
  [15, 340],
  [20, 450],
  [25, 560],
  [30, 660],
  [35, 760],
  [40, 870],
  [45, 990],
  [50, 1090],
  [60, 1300],
  [70, 1510],
  [80, 1730],
  [90, 1930],
  [100, 2130],
];

/** Appended table 2 イ, イの2, イの3, イの5, イの6 and Article 77-6 (3). */
const HOKKAIDO_SPECIALS: Specials = [
  [321, 340, 6820],
  [841, 880, 12650],
];
const HOKKAIDO_LOCAL_SPECIALS: Specials = [
  [101, 110, 2530],
  [292, 310, 6820],
];
const EAST_SPECIALS: Specials = [
  [201, 220, 3850],
  [221, 240, 4180],
  [321, 340, 5940],
  [341, 360, 6270],
  [461, 480, 8030],
  [841, 880, 11990],
  [1521, 1560, 17270],
  [1961, 2000, 20680],
  [2401, 2440, 24090],
  [2841, 2880, 27500],
  [3521, 3560, 32780],
  [3961, 4000, 36190],
  [4401, 4440, 39600],
  [4841, 4880, 43010],
];
const EAST_LOCAL_SPECIALS: Specials = [
  [11, 15, 260],
  [16, 20, 350],
  [21, 23, 440],
  [24, 28, 530],
  [33, 37, 720],
  [42, 46, 910],
  [47, 55, 1040],
  [56, 64, 1230],
  [65, 73, 1410],
  [74, 82, 1600],
  [83, 91, 1790],
  [101, 110, 2090],
  [129, 146, 2750],
  [183, 200, 3850],
  [201, 219, 4180],
  [220, 237, 4620],
  [292, 310, 5940],
  [311, 328, 6270],
  [420, 437, 8030],
  [438, 455, 8360],
  [547, 582, 10120],
  [583, 619, 10450],
  [729, 764, 11660],
  [765, 800, 11990],
  [947, 982, 13530],
  [1129, 1164, 15070],
];
const KYUSHU_SPECIALS: Specials = [
  [301, 320, 6600],
  [321, 340, 6820],
  [341, 360, 7150],
  [381, 400, 7700],
  [421, 440, 8250],
  [441, 460, 8580],
  [461, 480, 8800],
  [481, 500, 9130],
  [521, 540, 9680],
  [561, 580, 10230],
  [581, 600, 10560],
  [641, 680, 11110],
  [681, 720, 11440],
  [721, 760, 11770],
  [841, 880, 12650],
  [881, 920, 12980],
  [921, 960, 13310],
  [961, 1000, 13640],
  [1081, 1120, 14520],
  [1121, 1160, 14850],
  [1161, 1200, 15180],
  [1201, 1240, 15510],
  [1321, 1360, 16390],
  [1361, 1400, 16720],
  [1401, 1440, 17050],
  [1521, 1560, 17930],
  [1561, 1600, 18260],
  [1601, 1640, 18590],
  [1641, 1680, 18920],
  [1761, 1800, 19800],
  [1801, 1840, 20130],
  [1841, 1880, 20460],
  [1961, 2000, 21340],
];
const HONSHU_LOCAL_SPECIALS: Specials = [
  [11, 15, 240],
  [16, 20, 330],
  [21, 23, 420],
  [24, 28, 510],
  [33, 37, 680],
  [42, 46, 860],
  [47, 55, 990],
  [56, 64, 1170],
  [65, 73, 1340],
  [74, 82, 1520],
  [83, 91, 1690],
  [101, 110, 1980],
  [292, 310, 5720],
];

/** Appended table 2 イの4: `[upper limit, central km]` of the local-line distance bands. */
const LOCAL_BANDS: Steps = [
  [15, 13],
  [20, 18],
  [23, 22],
  [28, 26],
  [32, 30],
  [37, 35],
  [41, 39],
  [46, 44],
  [55, 51],
  [64, 60],
  [73, 69],
  [82, 78],
  [91, 87],
  [100, 96],
  [110, 105],
  [128, 119],
  [146, 137],
  [164, 155],
  [182, 173],
  [200, 191],
  [219, 210],
  [237, 228],
  [255, 246],
  [273, 264],
  [291, 282],
  [310, 301],
  [328, 319],
  [346, 337],
  [364, 355],
  [382, 373],
  [400, 391],
  [419, 410],
  [437, 428],
  [455, 446],
  [473, 464],
  [491, 482],
  [510, 501],
  [528, 519],
  [546, 537],
  [582, 564],
  [619, 601],
  [655, 637],
  [691, 673],
  [728, 710],
  [764, 746],
  [800, 782],
  [837, 819],
  [873, 855],
  [910, 892],
  [946, 928],
  [982, 964],
  [1019, 1001],
  [1055, 1037],
  [1091, 1073],
  [1128, 1110],
  [1164, 1146],
  [1200, 1182],
];

/** Articles 84 to 84-5: up to 3, 6 and 10 km. */
const SHORT_FARES: Record<
  JrTariff,
  Record<'trunk' | 'other', readonly [number, number, number]>
> = {
  honshu: { trunk: [150, 190, 200], other: [150, 190, 210] },
  'osaka-urban': { trunk: [140, 170, 190], other: [140, 170, 190] },
  hokkaido: { trunk: [210, 270, 310], other: [210, 270, 320] },
  east: { trunk: [160, 200, 210], other: [160, 200, 220] },
  shikoku: { trunk: [190, 240, 280], other: [190, 240, 280] },
  kyushu: { trunk: [200, 240, 270], other: [200, 240, 270] },
};

/**
 * Articles 77-10 (2) and 84-5 (2): `[擬制キロ, 営業キロ or null for any, yen]` on local lines in
 * Kyushu.
 */
const KYUSHU_LOCAL_SPECIALS: readonly (readonly [number, number | null, number])[] = [
  [4, 3, 210],
  [11, null, 320],
  [16, null, 360],
  [17, 15, 360],
  [21, null, 470],
  [22, null, 470],
  [26, 23, 580],
  [31, 28, 700],
  [36, 32, 840],
  [41, 37, 940],
  [46, 41, 1070],
  [51, 46, 1170],
  [61, 55, 1380],
  [71, 64, 1610],
  [81, 73, 1730],
  [91, 82, 1950],
  [101, 91, 2130],
  [121, null, 2670],
  [141, 128, 3150],
  [161, 146, 3580],
  [181, 164, 4120],
];

function stepValue(steps: Steps, km: number): number | undefined {
  return steps.find(([limit]) => km <= limit)?.[1];
}

/** A fraction of a kilometre counts as a whole one. Sums of tenths are cleaned up first. */
export function wholeKm(km: number): number {
  return Math.ceil(Math.round(km * 1000) / 1000);
}

/** Article 77 (2): the distance that stands for its band. */
export function trunkBandKm(km: number): number {
  const [start, width, first] =
    km <= 50 ? [11, 5, 13] : km <= 100 ? [51, 10, 55] : km <= 600 ? [101, 20, 110] : [601, 40, 620];
  return first + Math.floor((km - start) / width) * width;
}

/**
 * Article 77 (1): graduated rates, rounded up to 10 yen up to 100 km and half up to 100 yen
 * beyond, then 10% tax. The tax is rounded half up to 10 yen, inside JR East always up.
 */
function rateFare(km: number, bandKm: number, rates: Rates, tax: 'half-up' | 'up'): number {
  let sen = 0;
  let from = 0;
  for (const [limit, rate] of rates) {
    const upTo = Math.min(bandKm, limit);
    if (upTo > from) {
      sen += (upTo - from) * rate;
      from = upTo;
    }
  }
  const net = km <= 100 ? Math.ceil(sen / 1000) * 10 : Math.floor(sen / 10_000 + 0.5) * 100;
  const taxTens = net / 100;
  return net + (tax === 'up' ? Math.ceil(taxTens) : Math.floor(taxTens + 0.5)) * 10;
}

function specialFare(specials: Specials, km: number): number | undefined {
  return specials.find(([from, to]) => km >= from && km <= to)?.[2];
}

function trunkFare(tariff: JrTariff, km: number): number | undefined {
  const byRate = (rates: Rates, tax: 'half-up' | 'up' = 'half-up') =>
    rateFare(km, trunkBandKm(km), rates, tax);
  switch (tariff) {
    case 'honshu':
      return byRate(HONSHU);
    case 'osaka-urban':
      return km <= 600 ? byRate(OSAKA_URBAN) : undefined;
    case 'east':
      return specialFare(EAST_SPECIALS, km) ?? byRate(EAST, 'up');
    case 'hokkaido':
      return km <= 100
        ? stepValue(HOKKAIDO_UP_TO_100, km)
        : (specialFare(HOKKAIDO_SPECIALS, km) ?? byRate(HOKKAIDO));
    case 'shikoku':
      return km <= 100 ? stepValue(SHIKOKU_UP_TO_100, km) : byRate(SHIKOKU);
    case 'kyushu':
      return km <= 100
        ? stepValue(KYUSHU_UP_TO_100, km)
        : (specialFare(KYUSHU_SPECIALS, km) ?? byRate(KYUSHU));
  }
}

function localFare(tariff: 'honshu' | 'hokkaido' | 'east', km: number): number | undefined {
  const bandKm = stepValue(LOCAL_BANDS, km);
  if (bandKm === undefined) {
    return undefined;
  }
  if (tariff === 'east') {
    return specialFare(EAST_LOCAL_SPECIALS, km) ?? rateFare(km, bandKm, EAST_LOCAL, 'up');
  }
  if (tariff === 'hokkaido') {
    return km <= 100
      ? stepValue(HOKKAIDO_LOCAL_UP_TO_100, km)
      : (specialFare(HOKKAIDO_LOCAL_SPECIALS, km) ??
          rateFare(km, bandKm, HOKKAIDO_LOCAL, 'half-up'));
  }
  return specialFare(HONSHU_LOCAL_SPECIALS, km) ?? rateFare(km, bandKm, HONSHU_LOCAL, 'half-up');
}

const COMPANY_RULES: Record<JrTariff, LongDistanceRule> = {
  honshu: 'trunkFare',
  'osaka-urban': 'osakaUrbanFare',
  hokkaido: 'hokkaidoFare',
  east: 'eastFare',
  shikoku: 'shikokuFare',
  kyushu: 'kyushuFare',
};

function shortFare(tariff: JrTariff, kind: JrLineKind, km: number): number {
  const row = SHORT_FARES[tariff][kind === 'trunk' ? 'trunk' : 'other'];
  return km <= 3 ? row[0] : km <= 6 ? row[1] : row[2];
}

/** Fare of one tariff for one distance, without additions, charges or station-pair amounts. */
export function jrTariffFare(tariff: JrTariff, distance: JrDistance): JrTariffResult {
  const { kind } = distance;
  const operatingKm = wholeKm(distance.operatingKm);
  if (!Number.isFinite(operatingKm) || operatingKm <= 0) {
    return { status: 'MISSING_DATA', amountYen: null, reason: 'The distance is not known.' };
  }
  const isIsland = tariff === 'shikoku' || tariff === 'kyushu';
  const usesFareKm = kind === 'mixed' || (kind === 'local' && isIsland);
  // Honshu, East and Hokkaido price the first 10 km by operating km even on mixed routes.
  if (operatingKm <= 10 && !(usesFareKm && isIsland)) {
    return { status: 'OK', amountYen: shortFare(tariff, kind, operatingKm), rule: 'shortFare' };
  }
  if (usesFareKm && distance.fareKm === null) {
    return {
      status: 'MISSING_DATA',
      amountYen: null,
      reason: 'A local line is used, but its converted km for fare calculation are not known.',
    };
  }
  const km = usesFareKm ? wholeKm(distance.fareKm ?? 0) : operatingKm;
  if (tariff === 'kyushu' && usesFareKm) {
    const special = KYUSHU_LOCAL_SPECIALS.find(
      ([fareKm, onlyOperatingKm]) =>
        fareKm === km &&
        (onlyOperatingKm === null
          ? // Article 84-5 (2) ロ limits the mixed case of 11 km to 10 operating km.
            kind === 'local' || (km === 11 && operatingKm === 10)
          : onlyOperatingKm === operatingKm && (kind === 'local' || km === 4)),
    );
    if (special !== undefined) {
      return { status: 'OK', amountYen: special[2], rule: km <= 11 ? 'shortFare' : 'kyushuFare' };
    }
  }
  if (km <= 10) {
    return { status: 'OK', amountYen: shortFare(tariff, kind, km), rule: 'shortFare' };
  }
  const isLocalTable = kind === 'local' && !isIsland;
  const amountYen =
    isLocalTable && tariff !== 'osaka-urban' ? localFare(tariff, km) : trunkFare(tariff, km);
  if (amountYen === undefined) {
    return {
      status: 'MISSING_DATA',
      amountYen: null,
      reason: `The published table has no fare for ${km} km.`,
    };
  }
  const rule =
    tariff !== 'honshu'
      ? COMPANY_RULES[tariff]
      : kind === 'trunk'
        ? 'trunkFare'
        : kind === 'local'
          ? 'localFare'
          : 'mixedFare';
  return { status: 'OK', amountYen, rule };
}

/**
 * Article 85: the addition of one company for its own part of a through route. Cases the article
 * does not describe stay unknown.
 */
export function jrCompanyAddition(
  company: 'hokkaido' | 'east' | 'shikoku' | 'kyushu',
  distance: JrDistance,
): JrTariffResult {
  const { kind } = distance;
  const undescribed = (reason: string): JrTariffResult => ({
    status: 'MISSING_DATA',
    amountYen: null,
    reason,
  });
  if (kind === 'local' && (company === 'shikoku' || company === 'kyushu')) {
    return undescribed(
      `Article 85 does not describe an addition for a part of JR ${company} on local lines only.`,
    );
  }
  let own = distance;
  if (company === 'kyushu' && kind === 'mixed') {
    if (distance.fareKm === null) {
      return jrTariffFare(company, distance);
    }
    if (wholeKm(distance.fareKm) <= 10) {
      // Article 85 (4) ハ, proviso: both amounts by fare-calculation km, without the special ones.
      own = { kind: 'trunk', operatingKm: distance.fareKm, fareKm: null };
    }
  } else if (
    (company === 'hokkaido' || company === 'shikoku') &&
    wholeKm(distance.operatingKm) <= 10
  ) {
    return undescribed(
      `Article 85 does not describe an addition for up to 10 km of JR ${company}.`,
    );
  }
  const companyFare = jrTariffFare(company, own);
  const honshuFare = jrTariffFare('honshu', own);
  if (companyFare.status !== 'OK') {
    return companyFare;
  }
  if (honshuFare.status !== 'OK') {
    return honshuFare;
  }
  return {
    status: 'OK',
    amountYen: companyFare.amountYen - honshuFare.amountYen,
    rule: 'companySurcharge',
  };
}
