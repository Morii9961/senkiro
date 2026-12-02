import type { FareRule, RegionalFareRulePack, ResolvedPath, SkId } from '@senkiro/contracts';
import type { TrackGraphIndex } from '@senkiro/domain-core';
import { metroFareDistance } from './metro-distance.ts';
import { explain, fareRule, officialSource } from './sources.ts';

const hankyu = officialSource(
  'hankyu-ordinary-fares',
  '阪急電鉄',
  '旅客営業規則 別表第2号',
  'https://www.hankyu.co.jp/traveler/01_ryoryaku.pdf',
);
const keihan = officialSource(
  'keihan-ordinary-fares',
  '京阪電気鉄道',
  '大人普通旅客運賃・営業キロ程表',
  'https://www.keihan.co.jp/traffic/ticket/information/terms/assets/pdf/terms-003-01_20251001.pdf',
  '2025-10-01',
);
const hanshin = officialSource(
  'hanshin-ordinary-fares',
  '阪神電気鉄道',
  '阪神線 旅客営業規則',
  'https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-passenger.pdf',
  '2026-03-14',
);
export const kintetsuFareSource = officialSource(
  'kintetsu-ordinary-fares',
  '近畿日本鉄道',
  '旅客運賃表・営業キロ程表',
  'https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf',
  '2026-03-14',
);
const metro = officialSource(
  'osaka-metro-ordinary-fares',
  'Osaka Metro',
  '地下鉄普通運賃',
  'https://subway.osakametro.co.jp/guide/fare/fare/price.php',
);
const metroDistance = officialSource(
  'osaka-metro-fare-distance',
  'Osaka Metro',
  '旅客営業規則 別表2 運賃計算キロ程表',
  'https://subway.osakametro.co.jp/guide/libray/unsoyakan/20250119_ryokakueigyoukisoku_bessi.pdf',
  '2025-01-19',
);
const kyotoSubway = officialSource(
  'kyoto-subway-ordinary-fares',
  '京都市交通局',
  '京都市営地下鉄 普通運賃',
  'https://www2.city.kyoto.lg.jp/kotsu/webguide/ja/fare/fare_tika.html',
  '2025-10-01',
);
export const kansaiPrivateSources = [
  hankyu,
  keihan,
  hanshin,
  kintetsuFareSource,
  metro,
  metroDistance,
  kyotoSubway,
];

const metroDistanceRule = fareRule(
  'osaka-metro-station-pair-distance',
  'osaka-metro',
  'base_fare',
  metroDistance,
  'Osaka Metro 旅客営業規則 第51条・別表2',
  'Use the official station-pair fare distance and published zone exceptions.',
  '2025-01-19',
);
const keihanAddition = fareRule(
  'keihan-oto-nakanoshima-addition',
  'keihan',
  'base_fare',
  keihan,
  '京阪 旅客営業規則 別表第1号 加算運賃',
  'Include the addition for each applicable Oto or Nakanoshima fare section.',
  '2025-10-01',
);
const keihanSpecificSource = officialSource(
  'keihan-specific-ordinary-fares',
  '京阪電気鉄道',
  '特定運賃 成人普通運賃',
  'https://www.keihan.co.jp/traffic/ticket/information/identify.html',
);
kansaiPrivateSources.push(keihanSpecificSource);
const keihanSpecific = fareRule(
  'keihan-specific-ordinary-fare',
  'keihan',
  'specific_section',
  keihanSpecificSource,
  '京阪 普通券の特定運賃',
  'Use the published special adult ordinary fare for the station pair.',
  '2025-10-01',
);
const keihanSpecificYen = new Map([
  ['京橋', 180],
  ['千林', 240],
  ['大和田', 320],
  ['枚方市', 400],
]);
const keihanSpecificTag = 'keihan-specific:';

const hanshinAddition = fareRule(
  'hanshin-namba-addition',
  'hanshin',
  'base_fare',
  hanshin,
  '阪神線 旅客営業規則 別表2号 大阪難波〜西九条',
  'Include the addition for the Osaka-Namba–Nishikujo section.',
  '2026-03-14',
);

export type FareBand = readonly [upperKm: number, yen: number];

export function bandFare(km: number, bands: readonly FareBand[]): number | undefined {
  return bands.find(([upperKm]) => km <= upperKm)?.[1];
}

const keishin = 'sk:line:kansai:keihan-keishin';
const otsuBands: FareBand[] = [
  [5, 200],
  [10, 280],
  [15, 380],
];
const metroZones = [190, 240, 290, 340, 390];
const metroZoneTag = 'metro-fare-zone:';

interface Tariff {
  scope: string;
  lines: readonly string[];
  bands: readonly FareBand[];
  rule: FareRule;
  extraRules?: FareRule[];
}

const tariffs: Tariff[] = [
  {
    scope: 'hankyu',
    lines: ['hankyu-kyoto', 'hankyu-senri', 'hankyu-kobe', 'hankyu-takarazuka'],
    bands: [
      [4, 170],
      [9, 200],
      [14, 240],
      [19, 280],
      [26, 290],
      [33, 330],
      [42, 390],
      [51, 410],
      [60, 480],
      [70, 540],
      [76, 640],
    ],
    rule: fareRule(
      'hankyu-base-fare',
      'hankyu',
      'base_fare',
      hankyu,
      '阪急 旅客営業規則 第45条・別表第2号',
      'Adult ordinary fare including the accessibility charge.',
      '2023-04-01',
    ),
  },
  {
    scope: 'keihan',
    lines: ['keihan-main', 'keihan-oto', 'keihan-nakanoshima', 'keihan-keishin'],
    bands: [
      [3, 180],
      [7, 240],
      [12, 320],
      [17, 360],
      [22, 400],
      [28, 420],
      [34, 440],
      [40, 460],
      [46, 480],
      [52, 490],
      [54, 500],
    ],
    rule: fareRule(
      'keihan-base-fare',
      'keihan',
      'base_fare',
      keihan,
      '京阪 旅客営業規則 別表第1号',
      'Adult ordinary fare for the Keihan or Otsu network.',
      '2025-10-01',
    ),
    extraRules: [keihanAddition, keihanSpecific],
  },
  {
    scope: 'hanshin',
    lines: ['hanshin-main', 'hanshin-namba'],
    bands: [
      [4, 160],
      [8, 200],
      [13, 250],
      [18, 280],
      [24, 300],
      [30, 320],
      [34, 330],
    ],
    rule: fareRule(
      'hanshin-base-fare',
      'hanshin',
      'base_fare',
      hanshin,
      '阪神線 旅客営業規則 別表2号',
      'Adult ordinary fare including the accessibility charge.',
      '2026-03-14',
    ),
    extraRules: [hanshinAddition],
  },
  {
    scope: 'kintetsu',
    lines: ['kintetsu-kyoto', 'kintetsu-nara', 'kintetsu-namba', 'kintetsu-osaka'],
    bands: [
      [3, 180],
      [6, 240],
      [10, 300],
      [14, 360],
      [18, 430],
      [22, 490],
      [26, 530],
      [30, 590],
      [35, 680],
      [40, 760],
      [45, 830],
      [50, 910],
      [55, 1000],
      [60, 1070],
      [65, 1140],
      [70, 1210],
      [75, 1290],
      [80, 1370],
      [85, 1450],
      [90, 1530],
      [95, 1600],
      [100, 1670],
    ],
    rule: fareRule(
      'kintetsu-base-fare',
      'kintetsu',
      'base_fare',
      kintetsuFareSource,
      '近鉄 旅客営業規則 第64条・別表第4号',
      'Adult ordinary fare by tariff distance.',
      '2023-04-01',
    ),
  },
  {
    scope: 'osaka-metro',
    lines: [
      'osaka-metro-midosuji',
      'osaka-metro-sakaisuji',
      'osaka-metro-tanimachi',
      'osaka-metro-yotsubashi',
      'osaka-metro-chuo',
    ],
    bands: [
      [3, 190],
      [7, 240],
      [13, 290],
      [19, 340],
      [Infinity, 390],
    ],
    rule: fareRule(
      'osaka-metro-base-fare',
      'osaka-metro',
      'base_fare',
      metro,
      'Osaka Metro 旅客営業規則 第54・54条の2',
      'Adult ordinary fare by published fare zone.',
      '2025-01-19',
    ),
    extraRules: [metroDistanceRule],
  },
  {
    scope: 'kyoto-subway',
    lines: ['kyoto-subway-karasuma', 'kyoto-subway-tozai'],
    bands: [
      [3, 220],
      [7, 260],
      [11, 290],
      [15, 330],
      [Infinity, 360],
    ],
    rule: fareRule(
      'kyoto-subway-base-fare',
      'kyoto-subway',
      'base_fare',
      kyotoSubway,
      '京都市営地下鉄 普通運賃区分 1〜5区',
      'Adult ordinary fare by published fare zone.',
      '2025-10-01',
    ),
  },
];

const hanshinAdditionStations = new Set([
  'hanshin-ksj-007187',
  'hanshin-ksj-007253',
  'hanshin-ksj-007283',
  'hanshin-ksj-007294',
  'hanshin-osaka-namba',
]);
const nakanoshimaAdditionStations = new Set(['大江橋', '渡辺橋', '中之島']);

function pricingTags(path: ResolvedPath, graph: TrackGraphIndex): string[] {
  const tags = new Set<string>();
  for (const leg of path.legs) {
    const lines = graph.getSegment(leg.segmentId)?.railLineIds ?? [];
    const endpoints = [leg.fromStationId, leg.toStationId];
    for (const line of lines) {
      tags.add(line);
    }
    if (
      lines.includes('sk:line:kansai:keihan-nakanoshima') &&
      endpoints.some((id) => nakanoshimaAdditionStations.has(graph.getStation(id)?.names.ja ?? ''))
    ) {
      tags.add('keihan-nakanoshima-addition');
    }
    if (
      lines.includes('sk:line:kansai:hanshin-namba') &&
      endpoints.every((id) => hanshinAdditionStations.has(id.slice('sk:station:kansai:'.length)))
    ) {
      tags.add('hanshin-namba-addition');
    }
  }
  return [...tags];
}

function createPack(tariff: Tariff, graph: TrackGraphIndex): RegionalFareRulePack {
  const { scope, rule } = tariff;
  const operatorId: SkId<'operator'> = `sk:operator:jp:${scope}`;
  const validFrom = rule.validFrom;
  const ruleVersion = `${scope}-${validFrom}`;
  const isMetro = scope === 'osaka-metro';
  const covered = new Set(tariff.lines.map((line) => `sk:line:kansai:${line}`));
  const avoidedLineIds = graph.dataset.lines
    .filter((line) => line.operatorId === operatorId && !covered.has(line.id))
    .map(({ id }) => id);

  return {
    id: `kansai-${scope}`,
    region: 'kansai',
    operatorScopes: [scope],
    ruleVersion,
    validFrom,
    validTo: null,
    rules: [rule, ...(tariff.extraRules ?? [])],
    fareZoneTags: [],
    tariffProviders: [
      {
        id: ruleVersion,
        operatorScope: scope,
        ruleVersion,
        validFrom,
        validTo: null,
        isSynthetic: false,
        disclaimer: null,
        lookupBaseFare({ operatingKm, fareZoneTags: tags }) {
          const km = isMetro || scope === 'kyoto-subway' ? operatingKm : Math.ceil(operatingKm);
          const specific = tags.find((tag) => tag.startsWith(keihanSpecificTag));
          const specificYen =
            specific && keihanSpecificYen.get(specific.slice(keihanSpecificTag.length));
          if (specificYen) {
            return { status: 'OK', amountYen: specificYen, ruleId: keihanSpecific.ruleId };
          }
          const zone = tags.find((tag) => tag.startsWith(metroZoneTag));
          const band = tags.includes(keishin) ? otsuBands : tariff.bands;
          const base = zone
            ? metroZones[Number(zone.slice(metroZoneTag.length)) - 1]
            : bandFare(km, band);
          if (base === undefined) {
            return {
              status: 'MISSING_DATA',
              amountYen: null,
              reason: 'No verified adult ordinary tariff band.',
            };
          }
          const keihanSections =
            Number(tags.includes('sk:line:kansai:keihan-oto')) +
            Number(tags.includes('keihan-nakanoshima-addition'));
          if (keihanSections) {
            return {
              status: 'OK',
              amountYen: base + keihanSections * 60,
              ruleId: keihanAddition.ruleId,
            };
          }
          if (tags.includes('hanshin-namba-addition')) {
            return {
              status: 'OK',
              amountYen: base + (km <= 4 ? 60 : 90),
              ruleId: hanshinAddition.ruleId,
            };
          }
          return { status: 'OK', amountYen: base, ruleId: rule.ruleId };
        },
      },
    ],
    resolveRoutePreference: ({ routePreference }) =>
      routePreference === 'shortest' ? { avoidedLineIds } : null,
    appliesTo: () => true,
    evaluate({ request, actualPath }) {
      if (
        actualPath.hasRepeatedStationOrSegment ||
        new Set(actualPath.stationIds).size !== actualPath.stationIds.length
      ) {
        return {
          status: 'UNSUPPORTED',
          statusReason: 'A one-way ordinary fare requires a non-repeating path.',
          billedPath: null,
          steps: [],
        };
      }
      if (
        !actualPath.legs.every(
          (leg) =>
            leg.operatorId === operatorId &&
            graph.getSegment(leg.segmentId)?.railLineIds.some((line) => covered.has(line)),
        ) ||
        (!isMetro && actualPath.totalOperatingKm === null)
      ) {
        return {
          status: 'MISSING_DATA',
          statusReason: 'The path leaves the verified operator coverage.',
          billedPath: null,
          steps: [],
        };
      }
      if (isMetro && !metroFareDistance(request.originStationId, request.destinationStationId)) {
        return {
          status: 'MISSING_DATA',
          statusReason: 'The official Osaka Metro station-pair distance is unavailable.',
          billedPath: null,
          steps: [],
        };
      }
      const tags = pricingTags(actualPath, graph);
      if (tags.includes(keishin) && tags.some((tag) => tag !== keishin)) {
        return {
          status: 'UNSUPPORTED',
          statusReason: 'The Keihan and Otsu networks require verified connection pricing.',
          billedPath: null,
          steps: [],
        };
      }
      return {
        status: 'OK',
        statusReason: 'The same adult base fare applies to paper and prepaid IC.',
        billedPath: actualPath,
        steps: isMetro ? [explain(metroDistanceRule)] : [],
      };
    },
    pricingUnits({ request, billedPath }) {
      let operatingKm: number;
      let metroZone: number | undefined;
      if (isMetro) {
        const pair = metroFareDistance(request.originStationId, request.destinationStationId);
        if (!pair) {
          return [];
        }
        operatingKm = pair.km;
        metroZone = pair.zone;
      } else {
        operatingKm = billedPath.totalOperatingKm ?? 0;
      }
      const tags = pricingTags(billedPath, graph);
      if (scope === 'keihan') {
        const stations = [request.originStationId, request.destinationStationId].map(
          (id) => graph.getStation(id)?.names.ja?.split('（')[0] ?? '',
        );
        if (stations.includes('大江橋')) {
          const destination = stations.find((name) => keihanSpecificYen.has(name));
          if (destination) {
            tags.push(`${keihanSpecificTag}${destination}`);
          }
        }
      }
      if (metroZone !== undefined) {
        tags.push(`${metroZoneTag}${metroZone}`);
      }
      return [
        {
          operatorId,
          operatorScope: scope,
          operatingKm,
          fareZoneTags: tags,
        },
      ];
    },
    ...(isMetro ? { pricingDistance: 'station_pair' } : {}),
  };
}

export function createKansaiPrivateRulePacks(graph: TrackGraphIndex): RegionalFareRulePack[] {
  return tariffs.map((tariff) => createPack(tariff, graph));
}
