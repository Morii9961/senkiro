import type {
  BaseEntity,
  EntityIdPrefix,
  LocalizedNames,
  SkId,
  SourceRecord,
  StationExternalLink,
} from '@senkiro/contracts';

export const checkedAt = '2026-12-23';
export const complexId = 'sk:complex:kanto:tokyo';
export const wardOrCity = '東京都千代田区';

export type TokyoOperator = 'jr-east' | 'jr-central' | 'tokyo-metro' | 'toei';
export type TokyoStation =
  | 'jr-east-tokyo'
  | 'jr-central-tokyo'
  | 'tokyo-metro-tokyo'
  | 'tokyo-metro-otemachi'
  | 'toei-otemachi';

export const operatorId = (operator: TokyoOperator): SkId<'operator'> =>
  `sk:operator:jp:${operator}`;
/** All five stations already exist in the Kanto registry. */
export const stationId = (station: TokyoStation): SkId<'station'> => `sk:station:kanto:${station}`;
export const lineId = (slug: string): SkId<'line'> => `sk:line:kanto:${slug}`;

/**
 * Chinese names use words Tokyo Metro prints in Simplified Chinese (`metroZh`): 检票口, 站台, 进出口,
 * 丸之内, 八重洲口, 皇居方向检票口 … JR East, JR Central and Toei print no Simplified Chinese plan of this
 * station, so their proper names follow the same pattern or keep the Japanese form.
 */
export function names(ja: string, en: string, zh: string): LocalizedNames {
  return { ja, ja_kana: null, en, zh };
}

export function entity<T extends EntityIdPrefix>(
  id: SkId<T>,
  label: LocalizedNames,
  sourceIds: string[],
): BaseEntity<T> {
  return {
    id,
    names: label,
    externalIds: {},
    provenance: { sourceIds, dataNature: 'manual-verified', lastVerifiedAt: checkedAt },
    validFrom: null,
    validTo: null,
  };
}

type Terms = Pick<SourceRecord, 'license' | 'licenseUrl' | 'commercialUse'>;

const factsOnly = 'Publisher rights reserved. Consulted for station facts only.';
const terms = {
  jrEast: {
    license: factsOnly,
    licenseUrl: 'https://www.jreast.co.jp/site/rules.html',
    commercialUse: 'conditional',
  },
  jrCentral: {
    license: `${factsOnly} The policy page states no permission to reuse content.`,
    licenseUrl: 'https://jr-central.co.jp/policy/',
    commercialUse: 'unknown',
  },
  metro: {
    license: factsOnly,
    licenseUrl: 'https://www.tokyometro.jp/terms/index.html',
    commercialUse: 'conditional',
  },
  toei: {
    license: factsOnly,
    licenseUrl: 'https://www.kotsu.metro.tokyo.jp/riyo/',
    commercialUse: 'conditional',
  },
  ecomo: {
    license: 'No reproduction, no commercial use. Consulted for station facts only.',
    licenseUrl: 'https://www.ecomo-rakuraku.jp/ja/info/rule.html',
    commercialUse: 'no',
  },
} satisfies Record<string, Terms>;

function official(
  slug: string,
  publisher: string,
  title: string,
  url: string,
  notes: string,
  rights: Terms,
  sourceDate: string | null = null,
) {
  return {
    id: `sk:source:tokyo:${slug}`,
    title,
    publisher,
    url,
    retrievedAt: checkedAt,
    sourceDate,
    ...rights,
    redistribution: 'no',
    shareAlike: false,
    attributionText: `${publisher} · ${title}`,
    notes,
  } satisfies SourceRecord;
}

export const jrMap = official(
  'jr-east-map',
  'JR東日本',
  '東京駅 構内図',
  'https://www.jreast.co.jp/estation/stations/1039.html',
  'Separate sheets for 1F, M2F, 2F, B1F, Keiyo B2F–B4F and Sobu B4F–B5F: every track with its direction, named gates, lifts A–T with their stops, the red step-free line, the passages between JR East and JR Central, and the way to Otemachi and the Marunouchi Line. The page dates the plans September 2026.',
  terms.jrEast,
  '2026-09',
);
export const jrMapEn = official(
  'jr-east-map-en',
  'JR East',
  'Tokyo Station map',
  'https://www.jreast.co.jp/e/stations/e1039.html',
  'English gate and passage names: Marunouchi South Exit, Yaesu Central Exit, Nihonbashi Exit, Northern Free Passage, Yaesu Connecting Passage. Same plans as the Japanese page.',
  terms.jrEast,
  '2026-09',
);
export const jrDoorPlan = official(
  'jr-east-shinkansen-doors',
  'JR東日本',
  '新幹線東京駅にホームドアを導入します',
  'https://www.jreast.co.jp/press/2025/20251007_ho01.pdf',
  'Platform doors planned for tracks 20 and 21 by the end of fiscal 2028 and for tracks 22 and 23 by the end of fiscal 2029.',
  terms.jrEast,
  '2025-10-07',
);
export const jrCentralMap = official(
  'jr-central-map',
  'JR東海',
  '東京駅 構内図・バリアフリー情報',
  'https://railway.jr-central.co.jp/station-guide/shinkansen/tokyo/map.html',
  'Tokaido Shinkansen tracks 14–19, two transfer gates from the JR East conventional lines, five ticket gates, the M2F halls and one lift per platform. The page prints no date.',
  terms.jrCentral,
);
export const metroTokyoMap = official(
  'tokyo-metro-tokyo-map',
  '東京メトロ',
  '東京駅 構内図',
  'https://www.tokyometro.jp/station/tokyo/yardmap/index_print.html',
  'M17: island platform with track 1 toward Ogikubo and track 2 toward Ikebukuro, the Central and North gates on B1F, stairs, escalators and lifts. The page dates the plan September 2026.',
  terms.metro,
  '2026-09',
);
export const metroOtemachiMap = official(
  'tokyo-metro-otemachi-map',
  '東京メトロ',
  '大手町駅 構内図',
  'https://www.tokyometro.jp/station/otemachi/yardmap/index_print.html',
  'M18, T09, C11 and Z08: tracks 1–8, ten named gates, printed floor labels, the paid passages between the lines, the red step-free line and exits A–E. The page dates the plan June 2026.',
  terms.metro,
  '2026-06',
);
export const metroAccess = official(
  'tokyo-metro-accessibility',
  '東京メトロ',
  '大手町駅・東京駅 バリアフリー設備',
  'https://www.tokyometro.jp/lang_en/station/otemachi/accessibility/index.html',
  'Which floors each lift, escalator and stair lift joins, with hours. States that the Tozai Line cannot be reached from the Chiyoda and Hanzomon lines through the underground passages without steps. Some gate names are older than those on the 2026 plan.',
  terms.metro,
  '2021-05-31',
);
export const metroZh = official(
  'tokyo-metro-zh',
  '东京Metro',
  '大手町站 无障碍设备（简体中文）',
  'https://www.tokyometro.jp/lang_cn/station/otemachi/accessibility/index.html',
  'Simplified Chinese wording printed by the operator: 检票口, 站台, 进出口, 丸之内, 八重洲口, 皇居方向检票口, 日比谷街方向检票口, 大手门方向检票口, 神田桥方向检票口, 产经前交叉路口方向检票口.',
  terms.metro,
);
export const toeiMap = official(
  'toei-otemachi-map',
  '東京都交通局',
  '大手町駅 駅立体図・出口案内',
  'https://www.kotsu.metro.tokyo.jp/subway/stations/otemachi.html',
  'I09: island platform, three separate gate halls, the lift in the south hall, the red step-free line to Exits D6 and D7, opening hours of Exits D2, D4 and D5, and the exit guide that sends JR passengers for the Marunouchi North Exit to Exits D1 and D3.',
  terms.toei,
);
export const accessGuide = official(
  'ecomo-station',
  '交通エコロジー・モビリティ財団',
  'らくらくおでかけネット 東京駅・大手町駅',
  'https://www.ecomo-rakuraku.jp/ja/station/大手町（東京）/',
  'Platform doors by track with the month of installation where known: JR East tracks 3–6, JR Central tracks 14–19, all Tokyo Metro and Toei tracks. The Otemachi station diagram there is dated September 2013 and is used for older gate names only.',
  terms.ecomo,
);
export const wikipediaTokyo = {
  id: 'sk:source:tokyo:wikipedia-tokyo',
  title: '東京駅',
  publisher: 'ウィキペディア日本語版',
  url: 'https://ja.wikipedia.org/wiki/東京駅',
  retrievedAt: checkedAt,
  sourceDate: null,
  license: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.ja',
  commercialUse: 'conditional',
  redistribution: 'conditional',
  shareAlike: true,
  attributionText: '「東京駅」『フリー百科事典 ウィキペディア日本語版』',
  notes:
    'Consulted for one contradiction only: the article puts the Chuo Line platform at the height of a third floor, while JR East prints 2F for all platforms above ground.',
} satisfies SourceRecord;
export const ksjSource = {
  id: 'sk:source:jp:mlit-ksj-n02-24',
  title: '国土数値情報 鉄道データ（N02・令和6年度 / 2024年版）',
  publisher: '国土交通省（MLIT）',
  url: 'https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02.html',
  retrievedAt: checkedAt,
  sourceDate: '2024',
  license: '公共データ利用規約（第1.0版）/ CC BY 4.0 互換',
  licenseUrl: 'https://nlftp.mlit.go.jp/ksj/other/agreement.html',
  commercialUse: 'yes',
  redistribution: 'yes',
  shareAlike: false,
  attributionText: '出典：国土数値情報（鉄道データ N02-24）（国土交通省）を加工して作成',
  notes: 'Station codes and platform-line midpoints of the five stations.',
} satisfies SourceRecord;

export const stationMaps: Record<TokyoStation, SourceRecord> = {
  'jr-east-tokyo': jrMap,
  'jr-central-tokyo': jrCentralMap,
  'tokyo-metro-tokyo': metroTokyoMap,
  'tokyo-metro-otemachi': metroOtemachiMap,
  'toei-otemachi': toeiMap,
};

function officialLink(
  operator: TokyoOperator,
  station: TokyoStation,
  kind: StationExternalLink['kind'],
  label: LocalizedNames,
  url = stationMaps[station].url,
): StationExternalLink {
  return {
    kind,
    label,
    url: url ?? '',
    operatorId: operatorId(operator),
    stationId: stationId(station),
    sourceId: stationMaps[station].id,
  };
}

/** Toei asks for links to its home page only. */
export const externalLinks = [
  officialLink(
    'jr-east',
    'jr-east-tokyo',
    'official_floor_map',
    names('JR東日本 東京駅 構内図', 'JR East Tokyo Station map', 'JR东日本 东京站站内图'),
  ),
  officialLink(
    'jr-central',
    'jr-central-tokyo',
    'official_floor_map',
    names('JR東海 東京駅 構内図', 'JR Central Tokyo Station map', 'JR东海 东京站站内图'),
  ),
  officialLink(
    'tokyo-metro',
    'tokyo-metro-tokyo',
    'official_floor_map',
    names('東京メトロ 東京駅 構内図', 'Tokyo Metro Tokyo Station map', '东京地铁 东京站站内图'),
  ),
  officialLink(
    'tokyo-metro',
    'tokyo-metro-otemachi',
    'official_floor_map',
    names(
      '東京メトロ 大手町駅 構内図',
      'Tokyo Metro Otemachi Station map',
      '东京地铁 大手町站站内图',
    ),
  ),
  officialLink(
    'toei',
    'toei-otemachi',
    'operator_info',
    names('都営地下鉄 公式サイト', 'Toei official site', '都营地铁官方网站'),
    'https://www.kotsu.metro.tokyo.jp/',
  ),
];

export const sources: SourceRecord[] = [
  ksjSource,
  jrMap,
  jrMapEn,
  jrDoorPlan,
  jrCentralMap,
  metroTokyoMap,
  metroOtemachiMap,
  metroAccess,
  metroZh,
  toeiMap,
  accessGuide,
  wikipediaTokyo,
];
