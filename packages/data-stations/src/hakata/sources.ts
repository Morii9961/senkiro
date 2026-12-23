import type {
  FareZone,
  LocalizedNames,
  SkId,
  SourceRecord,
  StationExternalLink,
} from '@senkiro/contracts';
import { createHubBuilder, names } from '../hub-kit/hub-builder.ts';

export const checkedAt = '2026-12-23';
export const complexId = 'sk:complex:kyushu:hakata';
export const wardOrCity = '福岡市博多区';

export type HakataOperator = 'jr-kyushu' | 'jr-west' | 'subway';

/** Registry IDs from the national catalogue, so that maps and city packs resolve to this hub. */
const registry: Record<
  HakataOperator,
  { operator: SkId<'operator'>; station: SkId<'station'>; zone: FareZone }
> = {
  'jr-kyushu': {
    operator: 'sk:operator:jp:ksj-17d69347c6',
    station: 'sk:station:jp:ksj-009030',
    zone: 'paid:ksj-17d69347c6',
  },
  'jr-west': {
    operator: 'sk:operator:jp:jr-west',
    station: 'sk:station:jp:ksj-009034',
    zone: 'paid:jr-west',
  },
  subway: {
    operator: 'sk:operator:jp:ksj-e57bc57dcc',
    station: 'sk:station:jp:ksj-009029',
    zone: 'paid:ksj-e57bc57dcc',
  },
};

export const operatorId = (operator: HakataOperator) => registry[operator].operator;
export const stationId = (operator: HakataOperator) => registry[operator].station;
/**
 * The last segment of the operator ID; the station legend looks the zone up by it. JR Kyushu runs the
 * conventional gates and JR West the Shinkansen gates, so the company boundary is also the fare boundary.
 */
export const paid = (operator: HakataOperator) => registry[operator].zone;

export const lines = {
  kagoshima: 'sk:line:jp:ksj-8c212861a5',
  nippo: 'sk:line:jp:ksj-5a80ecfcb6',
  nagasaki: 'sk:line:jp:ksj-22b4a59755',
  kyudai: 'sk:line:jp:ksj-b89268c4ed',
  sasaguri: 'sk:line:jp:ksj-a22d49894a',
  kyushuShinkansen: 'sk:line:jp:ksj-e551bdb3d8',
  sanyoShinkansen: 'sk:line:jp:ksj-44bb97171d',
  hakataMinami: 'sk:line:jp:ksj-29da5e3286',
  airport: 'sk:line:jp:ksj-8382fabc40',
  nanakuma: 'sk:line:jp:ksj-ee93bf16a8',
} satisfies Record<string, SkId<'line'>>;

/** `M2F` stands for the printed 中2F, a floor between the street and the conventional platforms. */
export type Floor = 'B5F' | 'B4F' | 'B3F' | 'B2F' | 'B1F' | '1F' | 'M2F' | '2F' | '3F';

export const { entity, level, sector } = createHubBuilder<Floor>({
  hub: 'hakata',
  complexId,
  checkedAt,
  stationOf: (zone) => {
    const owner = Object.values(registry).find((entry) => entry.zone === zone);
    if (!owner) {
      throw new Error(`No Hakata operator for ${zone}`);
    }
    return owner.station;
  },
});

type Terms = Pick<SourceRecord, 'license' | 'licenseUrl' | 'commercialUse' | 'redistribution'>;

const consulted = (licenseUrl: string | null): Terms => ({
  license: licenseUrl
    ? 'Publisher rights reserved. Consulted for station facts only.'
    : 'Unknown: no site-wide terms page was found. Consulted for station facts only.',
  licenseUrl,
  commercialUse: 'conditional',
  redistribution: 'no',
});
const terms = {
  jr: consulted(null),
  subway: consulted('https://subway.city.fukuoka.lg.jp/utility/'),
  ecomo: {
    license: 'No reproduction, no commercial use. Consulted for station facts only.',
    licenseUrl: 'https://www.ecomo-rakuraku.jp/ja/info/rule.html',
    commercialUse: 'no',
    redistribution: 'no',
  },
  wikipedia: {
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.ja',
    commercialUse: 'conditional',
    redistribution: 'conditional',
  },
} satisfies Record<string, Terms>;

function source(
  slug: string,
  publisher: string,
  title: string,
  url: string,
  notes: string,
  rights: Terms,
  sourceDate: string | null = null,
) {
  return {
    id: `sk:source:hakata:${slug}`,
    title,
    publisher,
    url,
    retrievedAt: checkedAt,
    sourceDate,
    ...rights,
    shareAlike: rights === terms.wikipedia,
    attributionText: `${publisher} · ${title}`,
    notes,
  } satisfies SourceRecord;
}

export const jrMap = source(
  'jr-west-map',
  'JR西日本',
  '博多駅 構内図',
  'https://eki.jr-odekake.net/premises?id=0910127',
  'Floor plans of the whole JR station, 1F to 3F: every platform with its lines and directions, both 中2F passages, all gates, stairs and escalators 1–38 and lifts A–N. The device numbers are printed on the plan only, not in the station. Plan dated 18 September 2025.',
  terms.jr,
  '2025-09-18',
);
export const jrAccess = source(
  'jr-west-access',
  'JR西日本',
  '博多駅 バリアフリー情報',
  'https://eki.jr-odekake.net/barrierfree?id=0910127',
  'Step-free ways: tracks 1–8 from the North Gate only, tracks 11–16 from the Shinkansen Central Gate, and a lift beside the Hikari Hiroba Gate. Every gate on 1F is reached without a lift.',
  terms.jr,
);
export const jrKyushuMap = source(
  'jr-kyushu-map',
  'JR九州',
  '博多駅 構内図',
  'https://www.jrkyushu.co.jp/railway/station/1191771_1601.html',
  'Read by the SENKIRO source survey on 23 December 2026; the site refused the later request made for this pack, so the plan was not opened again. Used for its own names (ハンズ改札口, 中２階北通路), for the gates that take IC cards only, and for the direct gate to tracks 7 and 8. Plan dated October 2024.',
  terms.jr,
  '2024-10-01',
);
export const subwayMap = source(
  'subway-map',
  '福岡市交通局',
  '博多駅 構内図・階層図',
  'https://subway.city.fukuoka.lg.jp/eki/stations/hakata.php',
  'A pictorial view and a level diagram, B5F to street level: four gates, both platforms with directions, the transfer passage with its moving walkway, every numbered exit, and the floors where each lift stops. Undated.',
  terms.subway,
);
export const subwayZh = source(
  'subway-zh',
  '福冈市交通局',
  '地铁路线图（简体中文）',
  'https://subway.city.fukuoka.lg.jp/cha/route/',
  'Simplified Chinese wording printed by the operator: 福冈市地铁, 机场线, 七隈线, 博多站, 检票口.',
  terms.subway,
);
export const subwayEn = source(
  'subway-en',
  'Fukuoka City Transportation Bureau',
  'Route map (English)',
  'https://subway.city.fukuoka.lg.jp/eng/route/',
  'English wording printed by the operator: Fukuoka City Subway, Airport Line, Nanakuma Line.',
  terms.subway,
);
export const accessGuide = source(
  'ecomo-station',
  '交通エコロジー・モビリティ財団',
  'らくらくおでかけネット 博多駅',
  'https://www.ecomo-rakuraku.jp/ja/station/博多/',
  'Platform doors on both subway platforms, and the lift routes from each subway exit to its gate. Lists no platform doors for JR.',
  terms.ecomo,
);
export const wikipedia = source(
  'wikipedia',
  'ウィキペディア日本語版',
  '博多駅',
  'https://ja.wikipedia.org/wiki/博多駅',
  'Used for what the operators’ plans do not print: which company runs which part, station numbers, dead-end tracks, closed and one-way gates, and the building project over the tracks.',
  terms.wikipedia,
);

export const ksjSource = {
  id: 'sk:source:jp:mlit-ksj-n02-25',
  title: '国土数値情報（鉄道データ）N02 2025年度版',
  publisher: '国土交通省',
  url: 'https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html',
  retrievedAt: '2026-12-12',
  sourceDate: '2025',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/deed.ja',
  commercialUse: 'yes',
  redistribution: 'yes',
  shareAlike: false,
  attributionText:
    '「国土数値情報（鉄道データ）」（国土交通省）（https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html）をもとに SENKIRO 作成',
  notes: 'Station, line and operator codes, and station positions.',
} satisfies SourceRecord;

export const operatorMaps: Record<HakataOperator, SourceRecord> = {
  'jr-kyushu': jrKyushuMap,
  'jr-west': jrMap,
  subway: subwayMap,
};

function officialLink(
  operator: HakataOperator,
  label: LocalizedNames,
  url: string,
): StationExternalLink {
  return {
    kind: 'official_floor_map',
    label,
    url,
    operatorId: operatorId(operator),
    stationId: stationId(operator),
    sourceId: operatorMaps[operator].id,
  };
}

export const externalLinks = [
  officialLink(
    'jr-kyushu',
    names('JR九州 博多駅', 'JR Kyushu: Hakata Station', 'JR九州 博多站'),
    jrKyushuMap.url,
  ),
  officialLink(
    'jr-west',
    names('JR西日本 博多駅 構内図', 'JR West: Hakata Station plan', 'JR西日本 博多站站内图'),
    jrMap.url,
  ),
  officialLink(
    'subway',
    names('福岡市地下鉄 博多駅', 'Fukuoka City Subway: Hakata Station', '福冈市地铁 博多站'),
    subwayMap.url,
  ),
];

export const sources: SourceRecord[] = [
  ksjSource,
  jrMap,
  jrAccess,
  jrKyushuMap,
  subwayMap,
  subwayZh,
  subwayEn,
  accessGuide,
  wikipedia,
];
