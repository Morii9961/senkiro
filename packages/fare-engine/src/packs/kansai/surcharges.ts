import type {
  FareBreakdownItem,
  FareQuoteRequest,
  FareRule,
  ResolvedPath,
  SkId,
  SurchargeQuoteResult,
} from '@senkiro/contracts';
import type { TrackGraphIndex } from '@senkiro/domain-core';
import { bandFare, kintetsuFareSource } from './private.ts';
import { nozomiHasUnreservedSeats, seasonAdjustment } from './season-calendar.ts';
import { explain, fareRule, officialSource } from './sources.ts';

const central = officialSource(
  'jr-central-shinkansen-surcharges',
  'JR東海',
  '旅客営業規則 別表第2号',
  'https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000045002.pdf',
);
const centralSeason = officialSource(
  'jr-central-shinkansen-season',
  'JR東海',
  '旅客営業規則 別表第1号の3・4・5',
  'https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000045169.pdf',
);
const centralFree = officialSource(
  'jr-central-shinkansen-unreserved',
  'JR東海',
  'ピーク期間のぞみ全席指定席',
  'https://railway.jr-central.co.jp/nozomi/',
);
const west = officialSource(
  'jr-west-limited-express-charges',
  'JR西日本',
  'きっぷのルール 在来線B特急料金',
  'https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index54.html',
);
const westSeason = officialSource(
  'jr-west-reserved-season',
  'JR西日本',
  'きっぷのルール シーズン別指定席特急料金',
  'https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index52.html',
);
const green = officialSource(
  'jr-west-green-charges',
  'JR西日本',
  'きっぷのルール グリーン券料金',
  'https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index56.html',
);
const aSeat = officialSource(
  'jr-west-a-seat',
  'JR西日本',
  '有料着席サービス Aシート',
  'https://www.jr-odekake.net/railroad/service/suwaloca/',
);
const privace = officialSource(
  'hankyu-privace',
  '阪急電鉄',
  'PRiVACE 座席指定料金',
  'https://www.hankyu.co.jp/privace/index.html',
);
const premium = officialSource(
  'keihan-premium-car',
  '京阪電気鉄道',
  '旅客営業規則 別表第3号',
  'https://www.keihan.co.jp/traffic/ticket/information/terms/assets/pdf/terms-003-03.pdf',
);
export const kansaiSurchargeSources = [
  central,
  centralSeason,
  centralFree,
  west,
  westSeason,
  green,
  aSeat,
  privace,
  premium,
];

const from2026 = '2026-04-01';
const rules = {
  centralReserved: fareRule(
    'jr-central-reserved',
    'jr-central',
    'surcharge',
    central,
    'JR東海 旅客営業規則 別表第2号',
    'Use the published reserved-seat fee for the named Shinkansen service.',
    from2026,
  ),
  centralFree: fareRule(
    'jr-central-unreserved',
    'jr-central',
    'surcharge',
    central,
    'JR東海 旅客営業規則 別表第2号 特定特急料金',
    'Use the Kyoto–Shin-Osaka non-reserved fee.',
    from2026,
  ),
  centralSeason: fareRule(
    'jr-central-season',
    'jr-central',
    'surcharge',
    centralSeason,
    'JR東海 旅客営業規則 第57条の3・別表第1号の3〜5',
    'Apply the published season for the travel day.',
    from2026,
    '2028-03-31',
  ),
  centralReservedOnly: fareRule(
    'jr-central-nozomi-reserved-only',
    'jr-central',
    'surcharge',
    centralFree,
    'JR東海 のぞみ全席指定席の設定期間',
    'Nozomi has no unreserved seats on the published peak dates.',
    from2026,
    '2027-03-31',
  ),
  westReserved: fareRule(
    'jr-west-haruka-express',
    'jr-west',
    'surcharge',
    west,
    'JR西日本 きっぷのルール B特急料金 50 kmまで',
    'Apply the Kyoto–Shin-Osaka conventional express charge.',
    from2026,
  ),
  westSeason: fareRule(
    'jr-west-season',
    'jr-west',
    'surcharge',
    westSeason,
    'JR西日本 きっぷのルール 2026年度 シーズン別指定席特急料金',
    'Apply the published JR West seasonal adjustment.',
    from2026,
    '2027-03-31',
  ),
  centralGreen: fareRule(
    'jr-central-green',
    'jr-central',
    'surcharge',
    green,
    'JR きっぷのルール グリーン料金 東海道新幹線 100 kmまで',
    'Green accommodation with its applicable express charge.',
    from2026,
  ),
  westGreen: fareRule(
    'jr-west-green',
    'jr-west',
    'surcharge',
    green,
    'JR きっぷのルール グリーン料金 在来線特急 100 kmまで',
    'Green accommodation with its applicable express charge.',
    from2026,
  ),
  aSeat: fareRule(
    'jr-west-a-seat',
    'jr-west',
    'surcharge',
    aSeat,
    'JR西日本 Aシート 指定席券',
    'Ordinary A-seat reservation charge on services equipped with A-seat.',
    from2026,
  ),
  privace: fareRule(
    'hankyu-privace',
    'hankyu',
    'surcharge',
    privace,
    '阪急 PRiVACE 座席指定料金',
    'PRiVACE has a flat seat-reservation charge.',
    '2024-07-21',
  ),
  premium: fareRule(
    'keihan-premium-car',
    'keihan',
    'surcharge',
    premium,
    '京阪 旅客営業規則 別表第3号',
    'Premium Car has two distance-based seat-reservation amounts.',
    '2025-10-01',
  ),
  kintetsuExpress: fareRule(
    'kintetsu-express',
    'kintetsu',
    'surcharge',
    kintetsuFareSource,
    '近鉄 旅客運賃表 §3 特別急行料金',
    'Ordinary Kintetsu limited express supplement.',
    '2026-03-14',
  ),
  hinotoriRegular: fareRule(
    'kintetsu-hinotori-regular',
    'kintetsu',
    'surcharge',
    kintetsuFareSource,
    '近鉄 旅客運賃表 §3 特別車両料金 D',
    'Hinotori regular-car supplement in addition to the express fee.',
    '2026-03-14',
  ),
  hinotoriPremium: fareRule(
    'kintetsu-hinotori-premium',
    'kintetsu',
    'surcharge',
    kintetsuFareSource,
    '近鉄 旅客運賃表 §3 特別車両料金 C',
    'Hinotori premium-car supplement in addition to the express fee.',
    '2026-03-14',
  ),
};
export const kansaiSurchargeRules = Object.values(rules);

type KansaiSurchargeQuote = SurchargeQuoteResult & { fareItems?: FareBreakdownItem[] };

const jrWestKyotoPair = ['sk:station:kansai:jr-west-kyoto', 'sk:station:kansai:jr-west-shinosaka'];
const jrCentralKyotoPair = [
  'sk:station:kansai:jr-central-kyoto',
  'sk:station:kansai:jr-central-shinosaka',
];

const privaceStops = [
  '大阪梅田',
  '十三',
  '淡路',
  '茨木市',
  '高槻市',
  '長岡天神',
  '桂',
  '西院',
  '大宮',
  '烏丸',
  '京都河原町',
];
const premiumCarStops = [
  '淀屋橋',
  '北浜',
  '天満橋',
  '京橋',
  '守口市',
  '寝屋川市',
  '香里園',
  '枚方市',
  '樟葉',
  '淀',
  '中書島',
  '丹波橋',
  '七条',
  '祇園四条',
  '三条',
  '出町柳',
];
const aSeatStops = ['山科', '京都', '高槻', '新大阪', '大阪', '尼崎', '芦屋', '三ノ宮'];
const hinotoriStopsInCoverage = ['大阪難波', '大阪上本町', '鶴橋'];

const expressBands = [
  [40, 520],
  [80, 920],
  [140, 1340],
  [180, 1640],
  [Infinity, 1930],
] as const;
const hinotoriRegular = [
  [80, 100],
  [Infinity, 200],
] as const;
const hinotoriPremium = [
  [40, 300],
  [80, 400],
  [140, 600],
  [180, 800],
  [Infinity, 900],
] as const;

function priced(
  amountYen: number,
  rule: FareRule,
  operatorId: SkId<'operator'>,
  travelDate: string,
  otherRules: readonly FareRule[] = [],
): KansaiSurchargeQuote {
  if (
    (rule.validFrom && travelDate < rule.validFrom) ||
    (rule.validTo && travelDate > rule.validTo)
  ) {
    return { status: 'STALE_RULE', reason: 'The date is outside the verified surcharge tariff.' };
  }
  return {
    status: 'OK',
    item: {
      amountYen,
      operatorId,
      label: rule.names.ja ?? rule.articleRef,
      notes: rule.ruleId,
      productKind: 'surcharge',
      distanceKm: null,
      dataNature: 'derived',
    },
    disclaimer: null,
    steps: [explain(rule), ...otherRules.map((item) => explain(item))],
    sourceIds: [
      ...rule.provenance.sourceIds,
      ...otherRules.flatMap((item) => item.provenance.sourceIds),
    ],
  };
}

function namedService(request: FareQuoteRequest, serviceCategory: string | undefined): string {
  if (serviceCategory !== undefined) {
    return serviceCategory.toLowerCase();
  }
  if (request.routePreference?.startsWith('pack:')) {
    return request.routePreference.slice('pack:'.length).toLowerCase();
  }
  return '';
}

export function lookupKansaiSurcharge(
  request: FareQuoteRequest,
  path: ResolvedPath,
  graph: TrackGraphIndex,
  serviceCategory?: string,
): KansaiSurchargeQuote {
  const { originStationId, destinationStationId, surchargeType, travelDate } = request;
  if (surchargeType === 'hinotori') {
    return { status: 'UNSUPPORTED', reason: '未指定ひのとり座席档位' };
  }
  const unsupported = {
    status: 'UNSUPPORTED',
    reason: 'The selected seat product is not verified for this service and route.',
  } as const;
  const operator = path.operatorsInvolved[0];
  if (path.operatorsInvolved.length !== 1 || !operator || path.totalOperatingKm === null) {
    return unsupported;
  }
  const service = namedService(request, serviceCategory);
  const km = path.totalOperatingKm;
  const endpoints = [originStationId, destinationStationId];
  const endpointNames = endpoints.map(
    (id) => graph.getStation(id)?.names.ja?.split('（')[0]?.replace(/駅$/, '') ?? '',
  );
  const charge = (yen: number, rule: FareRule, others: readonly FareRule[] = []) =>
    priced(yen, rule, operator, travelDate, others);
  const greenCharge = (
    express: number,
    rule: FareRule,
    expressRule: FareRule,
    season: FareRule,
  ) => {
    const cabinFee = 1300;
    const result = charge(express + cabinFee, rule, [expressRule, season]);
    if (result.status !== 'OK') {
      return result;
    }
    return {
      ...result,
      fareItems: [
        {
          ...result.item,
          label: expressRule.articleRef,
          amountYen: express,
          notes: expressRule.ruleId,
        },
        { ...result.item, amountYen: cabinFee },
      ],
    };
  };

  if (
    operator === 'sk:operator:jp:jr-central' &&
    path.usesShinkansen &&
    endpoints.every((id) => jrCentralKyotoPair.includes(id))
  ) {
    const nozomi = /のぞみ|nozomi/.test(service);
    const hikariKodama = /ひかり|こだま|hikari|kodama/.test(service);
    if (surchargeType === 'limited_express_non_reserved') {
      if (nozomi && nozomiHasUnreservedSeats(travelDate) !== true) {
        return nozomiHasUnreservedSeats(travelDate) === false
          ? {
              status: 'UNSUPPORTED',
              reason: 'Nozomi operates without unreserved seats on this date.',
              steps: [explain(rules.centralReservedOnly, 'REJECTED')],
            }
          : {
              status: 'MISSING_DATA',
              reason: 'Nozomi seating availability is outside the published calendar.',
              steps: [explain(rules.centralReservedOnly, 'REJECTED')],
            };
      }
      if (service && !nozomi && !hikariKodama) {
        return unsupported;
      }
      return charge(870, rules.centralFree, nozomi ? [rules.centralReservedOnly] : []);
    }
    if (surchargeType !== 'limited_express_reserved' && surchargeType !== 'green_car') {
      return unsupported;
    }
    const adjustment = seasonAdjustment(travelDate, true);
    if (adjustment === undefined) {
      return {
        status: 'MISSING_DATA',
        reason: 'The Shinkansen reserved-seat calendar does not cover this date.',
      };
    }
    if (!nozomi && !hikariKodama) {
      return unsupported;
    }
    const reserved = (nozomi ? 2500 : 2290) + adjustment;
    return surchargeType === 'green_car'
      ? greenCharge(reserved - 530, rules.centralGreen, rules.centralReserved, rules.centralSeason)
      : charge(reserved, rules.centralReserved, [rules.centralSeason]);
  }

  if (operator === 'sk:operator:jp:jr-west' && !path.usesShinkansen) {
    if (
      surchargeType === 'a_seat' &&
      endpointNames.every((name) => aSeatStops.includes(name)) &&
      (!service || /新快速|special rapid/.test(service)) &&
      path.legs.every(({ railLineId }) => /jr-west-(kyoto|kobe|biwako)$/.test(railLineId))
    ) {
      return charge(840, rules.aSeat);
    }
    if (
      !endpoints.every((id) => jrWestKyotoPair.includes(id)) ||
      (service && !/はるか|haruka/.test(service))
    ) {
      return unsupported;
    }
    if (surchargeType === 'limited_express_non_reserved') {
      return charge(760, rules.westReserved);
    }
    if (surchargeType !== 'limited_express_reserved' && surchargeType !== 'green_car') {
      return unsupported;
    }
    const adjustment = seasonAdjustment(travelDate, false);
    if (adjustment === undefined) {
      return {
        status: 'MISSING_DATA',
        reason: 'The Haruka reserved-seat calendar does not cover this date.',
      };
    }
    return surchargeType === 'green_car'
      ? greenCharge(760 + adjustment, rules.westGreen, rules.westReserved, rules.westSeason)
      : charge(1290 + adjustment, rules.westReserved, [rules.westSeason]);
  }

  if (
    operator === 'sk:operator:jp:hankyu' &&
    surchargeType === 'privace' &&
    endpointNames.every((name) => privaceStops.includes(name)) &&
    path.legs.every(({ railLineId }) => railLineId === 'sk:line:kansai:hankyu-kyoto') &&
    (!service || /特急|limited express/.test(service))
  ) {
    return charge(500, rules.privace);
  }
  if (
    operator === 'sk:operator:jp:keihan' &&
    surchargeType === 'premium_car' &&
    endpointNames.every((name) => premiumCarStops.includes(name)) &&
    path.legs.every(({ railLineId }) => /^sk:line:kansai:keihan-(main|oto)$/.test(railLineId)) &&
    (!service || /特急|快速急行|ライナー|limited express|rapid express/.test(service))
  ) {
    return charge(km <= 34 ? 400 : 500, rules.premium);
  }
  if (operator === 'sk:operator:jp:kintetsu') {
    const express = bandFare(Math.ceil(km), expressBands);
    if (surchargeType === 'kintetsu_limited_express' && express !== undefined) {
      return charge(express, rules.kintetsuExpress);
    }
    if (
      (surchargeType === 'hinotori_regular' || surchargeType === 'hinotori_premium') &&
      endpointNames.every((name) => hinotoriStopsInCoverage.includes(name)) &&
      (!service || /ひのとり|hinotori/.test(service))
    ) {
      const regular = surchargeType === 'hinotori_regular';
      const rule = regular ? rules.hinotoriRegular : rules.hinotoriPremium;
      const amount = bandFare(Math.ceil(km), regular ? hinotoriRegular : hinotoriPremium);
      if (amount !== undefined && express !== undefined) {
        return serviceCategory === undefined
          ? charge(amount + express, rule, [rules.kintetsuExpress])
          : charge(amount, rule);
      }
    }
  }
  return unsupported;
}
