import type {
  FareZone,
  LocalizedNames,
  SkId,
  SourceRecord,
  StationExternalLink,
} from '@senkiro/contracts';
import { createHubBuilder, names } from '../hub-kit/hub-builder.ts';

export const checkedAt = '2026-12-23';
export const complexId = 'sk:complex:chubu:nagoya';
export const wardOrCity = '名古屋市中村区';

export type NagoyaOperator = 'jr-central' | 'meitetsu' | 'kintetsu' | 'subway' | 'aonami';

/** Registry IDs from the national catalogue, so that maps and city packs resolve to this hub. */
const registry: Record<
  NagoyaOperator,
  { operator: SkId<'operator'>; station: SkId<'station'>; zone: FareZone }
> = {
  'jr-central': {
    operator: 'sk:operator:jp:jr-central',
    station: 'sk:station:jp:ksj-005447',
    zone: 'paid:jr-central',
  },
  meitetsu: {
    operator: 'sk:operator:jp:ksj-8fd67facf0',
    station: 'sk:station:jp:ksj-005457',
    zone: 'paid:ksj-8fd67facf0',
  },
  kintetsu: {
    operator: 'sk:operator:jp:kintetsu',
    station: 'sk:station:jp:ksj-005463',
    zone: 'paid:kintetsu',
  },
  subway: {
    operator: 'sk:operator:jp:ksj-6303b6201c',
    station: 'sk:station:jp:ksj-005444',
    zone: 'paid:ksj-6303b6201c',
  },
  aonami: {
    operator: 'sk:operator:jp:ksj-a0cb53a6ff',
    station: 'sk:station:jp:ksj-005468',
    zone: 'paid:ksj-a0cb53a6ff',
  },
};

export const operatorId = (operator: NagoyaOperator) => registry[operator].operator;
export const stationId = (operator: NagoyaOperator) => registry[operator].station;
/** The last segment of the operator ID; the station legend looks the zone up by it. */
export const paid = (operator: NagoyaOperator) => registry[operator].zone;
/** Same company and station as `paid('jr-central')`, behind the Shinkansen gates. */
export const shinkansenZone = 'paid:jr-central-shinkansen' satisfies FareZone;

export const lines = {
  tokaido: 'sk:line:jp:ksj-837903ea23',
  chuo: 'sk:line:jp:ksj-a04bcb2480',
  kansai: 'sk:line:jp:ksj-f27eb3eecc',
  shinkansen: 'sk:line:jp:ksj-dbc890ec6e',
  meitetsu: 'sk:line:jp:ksj-151414ffae',
  kintetsu: 'sk:line:jp:ksj-4ae9653777',
  higashiyama: 'sk:line:jp:ksj-1d49d2a748',
  sakuradori: 'sk:line:jp:ksj-8327673fa9',
  aonami: 'sk:line:jp:ksj-ab2c97a9b2',
} satisfies Record<string, SkId<'line'>>;

export type Floor = 'B4F' | 'B3F' | 'B2F' | 'B1F' | 'M1F' | '1F' | '2F';

export const { entity, level, sector } = createHubBuilder<Floor>({
  hub: 'nagoya',
  complexId,
  checkedAt,
  stationOf: (zone) => {
    if (zone === shinkansenZone) {
      return stationId('jr-central');
    }
    const owner = Object.values(registry).find((entry) => entry.zone === zone);
    if (!owner) {
      throw new Error(`No Nagoya operator for ${zone}`);
    }
    return owner.station;
  },
});

type Terms = Pick<SourceRecord, 'license' | 'licenseUrl' | 'commercialUse' | 'redistribution'>;

const consulted = (licenseUrl: string): Terms => ({
  license: 'Publisher rights reserved. Consulted for station facts only.',
  licenseUrl,
  commercialUse: 'conditional',
  redistribution: 'no',
});
const terms = {
  jrCentral: consulted('https://jr-central.co.jp/policy/'),
  meitetsu: consulted('https://www.meitetsu.co.jp/site_policy/index.html'),
  kintetsu: consulted('https://www.kintetsu.co.jp/toppage/annai.html'),
  aonami: consulted('https://www.aonamiline.co.jp/site-policy'),
  cityTourism: consulted('https://www.nagoya-info.jp/zhcn/'),
  ccBy: {
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/deed.ja',
    commercialUse: 'yes',
    redistribution: 'yes',
  },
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
    id: `sk:source:nagoya:${slug}`,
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
  'jr-central-map',
  'JR東海',
  '名古屋駅 駅構内図',
  'https://railway.jr-central.co.jp/station-guide/shinkansen/nagoya/map.html',
  'Tracks 1–17 with lines and directions, the North, Central and South passages, every gate, and which passage each stairway, escalator and lift serves. Prints no floor labels. The note on the plan says track 1 has been closed since 1 October 2019 for construction. Image file name contains 250408.',
  terms.jrCentral,
  '2025-04-08',
);
export const jrAccess = source(
  'jr-central-access',
  'JR東海',
  '名古屋駅 バリアフリー',
  'https://railway.jr-central.co.jp/station-guide/shinkansen/nagoya/barrier-free.html',
  'Lifts and escalators per platform: every platform has a lift; tracks 12 and 13 have no escalator; track 2 has no down escalator, track 3 has one.',
  terms.jrCentral,
);
export const meitetsuMap = source(
  'meitetsu-map',
  '名古屋鉄道',
  '名鉄名古屋駅 構内図・立体図・バリアフリー経路図',
  'https://www.meitetsu.co.jp/train/station_info/line01/station/1201.html',
  'Gate floor B1F and platform floor B2F, stairs A–M, one-way central gates, the East Gate (entry only) on the platform floor, the Kintetsu transfer gate on track 1, lifts to each platform and from the West Gate to 1F. Image path dated 3 June 2026.',
  terms.meitetsu,
  '2026-06-03',
);
export const meitetsuZh = source(
  'meitetsu-zh',
  '名古屋铁道',
  '无障碍信息（简体中文）',
  'https://www.meitetsu.co.jp/chs/train/route/barrier_free/index.html',
  'Simplified Chinese wording printed by the operator: 名铁名古屋, 名古屋本线, 西检票口, 东检票口, 北检票口, 站台.',
  terms.meitetsu,
);
export const kintetsuMap = source(
  'kintetsu-map',
  '近畿日本鉄道',
  '近鉄名古屋駅 構内図',
  'https://www.kintetsu.co.jp/soukatsu/kounai/pdf/nagoya.pdf',
  'B1F terminal with four platforms and tracks 1–5, the M1F footbridge to the Front Gate, the underground gate, the JR and Meitetsu transfer gates, and the public ways to 1F, Meitetsu and the subway. Dated 1 August 2026.',
  terms.kintetsu,
  '2026-08-01',
);
export const kintetsuJrRoute = source(
  'kintetsu-step-free-jr',
  '近畿日本鉄道',
  'のりかえ案内 名古屋駅から JR線（段差なく乗換可能なルート）',
  'https://www.kintetsu.co.jp/station/station_info/pdf/Kintetsu-Nagoya_BF_01.pdf',
  'Step-free walking directions from the underground gate to JR, by the public lift to 1F. States that the Central Gate has no lift behind it.',
  terms.kintetsu,
  '2026-01-20',
);
export const kintetsuSubwayRoute = source(
  'kintetsu-step-free-subway',
  '近畿日本鉄道',
  'のりかえ案内 名古屋駅から 地下鉄東山線・桜通線（段差なく乗換可能なルート）',
  'https://www.kintetsu.co.jp/station/station_info/pdf/Kintetsu-Nagoya_BF_04.pdf',
  'Step-free walking directions: public lift to 1F, out by the Sakuradori side, the lift in the building north of it down one floor, then the subway Central Gate.',
  terms.kintetsu,
  '2026-01-20',
);
export const kintetsuZh = source(
  'kintetsu-zh',
  '近畿日本铁道',
  '从新干线站出发（简体中文）',
  'https://www.kintetsu.co.jp/foreign/chinese-kan/access/superexpress.html',
  'Simplified Chinese wording printed by the operator: 近铁名古屋站, JR名古屋站, 新干线.',
  terms.kintetsu,
);
export const subwayMap = source(
  'subway-map',
  '名古屋市交通局',
  '地下鉄駅構内図（交差駅）名古屋駅 H08・S02',
  'https://data.bodik.jp/dataset/6f6485f7-19d9-47ec-a1bd-f740f442d2fe',
  'Two plans in the city’s open data set: Higashiyama Line (North, Central and South gates, exits 1 and 3–10, lifts EV3, EV4, EV6 and EV7) and Sakuradori Line (West, West Central and East gates, exits 11–13, lifts EV1, EV2 and EV5). Neither prints floor labels. Files dated 30 March 2026, data set updated 26 August 2026.',
  terms.ccBy,
  '2026-08-26',
);
export const aonamiMap = source(
  'aonami-map',
  'あおなみ線（名古屋臨海高速鉄道）',
  '名古屋駅 駅構内図',
  'https://www.aonamiline.co.jp/train/an01-nagoya',
  'One gate, the JR transfer gate, one island platform above, two stairways, one escalator and one lift. Prints no floor labels. Image last modified 28 February 2025.',
  terms.aonami,
  '2025-02-28',
);
export const tourismZh = source(
  'tourism-zh',
  '名古屋观光会展局',
  '市内交通（简体中文）',
  'https://www.nagoya-info.jp/zhcn/access/traffic/',
  'Simplified Chinese wording printed by the city’s visitor bureau: 地铁, 名铁, 近铁, 青波线, 中央本线.',
  terms.cityTourism,
);
export const accessGuide = source(
  'ecomo-station',
  '交通エコロジー・モビリティ財団',
  'らくらくおでかけネット 名古屋駅',
  'https://www.ecomo-rakuraku.jp/ja/station/名古屋/',
  'Platform form, platform doors and lifts per operator. Calls the Sakuradori Line gate floor the second basement level.',
  terms.ecomo,
);
export const wikipedia = source(
  'wikipedia',
  'ウィキペディア日本語版',
  '名古屋駅・名鉄名古屋駅・近鉄名古屋駅',
  'https://ja.wikipedia.org/wiki/名古屋駅',
  'Used for three things the operators’ plans do not print: the depth of each platform floor, the first day of platform-door operation, and station numbers. The Meitetsu and Kintetsu articles were read as well.',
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

export const operatorMaps: Record<NagoyaOperator, SourceRecord> = {
  'jr-central': jrMap,
  meitetsu: meitetsuMap,
  kintetsu: kintetsuMap,
  subway: subwayMap,
  aonami: aonamiMap,
};

function officialLink(
  operator: NagoyaOperator,
  kind: StationExternalLink['kind'],
  label: LocalizedNames,
  url: string,
): StationExternalLink {
  return {
    kind,
    label,
    url,
    operatorId: operatorId(operator),
    stationId: stationId(operator),
    sourceId: operatorMaps[operator].id,
  };
}

/** The private operators and JR ask for links to their home pages; the subway plan is open data. */
export const externalLinks = [
  officialLink(
    'jr-central',
    'operator_info',
    names('JR東海 公式サイト', 'JR Central official site', 'JR东海官方网站'),
    'https://jr-central.co.jp/',
  ),
  officialLink(
    'meitetsu',
    'operator_info',
    names('名古屋鉄道 公式サイト', 'Meitetsu official site', '名铁官方网站'),
    'https://www.meitetsu.co.jp/',
  ),
  officialLink(
    'kintetsu',
    'operator_info',
    names('近畿日本鉄道 公式サイト', 'Kintetsu official site', '近铁官方网站'),
    'https://www.kintetsu.co.jp/',
  ),
  officialLink(
    'subway',
    'official_floor_map',
    names(
      '名古屋市営地下鉄 構内図（オープンデータ）',
      'Nagoya subway station plans (open data)',
      '名古屋市营地铁站内图（开放数据）',
    ),
    subwayMap.url,
  ),
  officialLink(
    'aonami',
    'operator_info',
    names('あおなみ線 公式サイト', 'Aonami Line official site', '青波线官方网站'),
    'https://www.aonamiline.co.jp/',
  ),
];

export const sources: SourceRecord[] = [
  ksjSource,
  jrMap,
  jrAccess,
  meitetsuMap,
  meitetsuZh,
  kintetsuMap,
  kintetsuJrRoute,
  kintetsuSubwayRoute,
  kintetsuZh,
  subwayMap,
  aonamiMap,
  tourismZh,
  accessGuide,
  wikipedia,
];
