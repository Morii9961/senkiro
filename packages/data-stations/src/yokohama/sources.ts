import type {
  BaseEntity,
  EntityIdPrefix,
  LocalizedNames,
  SkId,
  SourceRecord,
  StationExternalLink,
} from '@senkiro/contracts';

export const checkedAt = '2026-12-22';
export const complexId = 'sk:complex:kanto:yokohama';
export const wardOrCity = '横浜市西区';

export type YokohamaOperator =
  | 'jr-east'
  | 'tokyu'
  | 'yokohama-minatomirai'
  | 'keikyu'
  | 'sotetsu'
  | 'yokohama-subway';

export const operatorId = (operator: YokohamaOperator): SkId<'operator'> =>
  `sk:operator:jp:${operator}`;
/** `jr-east-yokohama` already exists in the Kanto registry; the others follow its pattern. */
export const stationId = (operator: YokohamaOperator): SkId<'station'> =>
  `sk:station:kanto:${operator}-yokohama`;
export const lineId = (slug: string): SkId<'line'> => `sk:line:kanto:${slug}`;

/**
 * Chinese names use words an operator or the city prints in Simplified Chinese (`minatomiraiZh`,
 * `cityZh`): 检票口, 南通道, 南北连接通道, 北西出口, 蓝线 … A proper name without such a source keeps its
 * Japanese form, e.g. みなみ西口.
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

const terms = {
  jrEast: {
    license: 'Publisher rights reserved. Consulted for station facts only.',
    licenseUrl: 'https://www.jreast.co.jp/site/rules.html',
    commercialUse: 'conditional',
  },
  tokyu: {
    license: 'Publisher rights reserved. Consulted for station facts only.',
    licenseUrl: 'https://www.tokyu.co.jp/use/',
    commercialUse: 'conditional',
  },
  minatomirai: {
    license: 'Publisher rights reserved. Consulted for station facts only.',
    licenseUrl: 'https://www.mm21railway.co.jp/info/sitepolicy.html',
    commercialUse: 'conditional',
  },
  keikyu: {
    license: 'Publisher rights reserved. Consulted for station facts only.',
    licenseUrl: 'https://www.keikyu.co.jp/website-guide.html',
    commercialUse: 'conditional',
  },
  sotetsu: {
    license: 'Publisher rights reserved. Consulted for station facts only.',
    licenseUrl: 'https://www.sotetsu.co.jp/terms/',
    commercialUse: 'conditional',
  },
  subway: {
    license: 'Publisher rights reserved. Consulted for station facts only.',
    licenseUrl:
      'https://navi.hamabus.city.yokohama.lg.jp/koutuu/pc/disclaimer/DisclaimerInformation',
    commercialUse: 'conditional',
  },
  city: {
    license: 'Map may not be used for profit. Consulted for station facts only.',
    licenseUrl:
      'https://www.city.yokohama.lg.jp/kurashi/machizukuri-kankyo/kotsu/tetsudo/saku-seibi/yokoturo.html',
    commercialUse: 'no',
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
    id: `sk:source:yokohama:${slug}`,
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
  '横浜駅 構内図',
  'https://www.jreast.co.jp/estation/stations/1638.html',
  'Tracks 3–10, 1F platforms over B1F concourses, six named gates with hours, the paid south corridor between the South and Central South gates, stairs, escalators and lifts per platform. The page dates the plan August 2026.',
  terms.jrEast,
  '2026-08',
);
export const jrInfo = official(
  'jr-east-info',
  'JR東日本',
  '駅の情報（横浜駅）',
  'https://www.jreast.co.jp/estation/station/info.aspx?StationCd=1638',
  'Station numbers JT05, JO13, JS13 and JK12, lines served and gate opening hours.',
  terms.jrEast,
);
export const jrTimetable = official(
  'jr-east-timetable',
  'JR東日本',
  '横浜駅 時刻表',
  'https://timetables.jreast.co.jp/timetable/list1638.html',
  'Lines and directions served.',
  terms.jrEast,
);
export const tokyuMap = official(
  'tokyu-map',
  '東急電鉄',
  '横浜駅 構内図・立体図',
  'https://www.tokyu.co.jp/area/yokohama/station/',
  'B5F island platform (track 1 on the east face, track 2 on the west), B3F gates, B2F north–south passage, the lift stops (1F–B1F–B3F, B1F–B2F–B3F, B3F–B5F) and escalator hours. Plan dated 28 November 2025.',
  terms.tokyu,
  '2025-11-28',
);
export const minatomiraiMap = official(
  'minatomirai-map',
  '横浜高速鉄道',
  '横浜駅 構内図',
  'https://www.mm21railway.co.jp/station/yokohama/stationmap.html',
  'Same platform, gates and passages as the Tokyu plan, drawn by the second operator; station number MM01.',
  terms.minatomirai,
);
export const minatomiraiZh = official(
  'minatomirai-zh',
  '横滨高速铁道',
  '横滨 车站内部指南地图（简体中文）',
  'https://www.mm21railway.co.jp/global/chinese_kan/station/yokohama/stationmap.html',
  'Simplified Chinese wording printed by the operator: 检票口, 东出口, 西出口, 北西出口, 北东出口A, 南通道, 南北连接通道, 东急东横线, 港未来线, 京急线, 相铁线.',
  terms.minatomirai,
);
export const keikyuMap = official(
  'keikyu-map',
  '京浜急行電鉄',
  '横浜駅 構内図・駅情報',
  'https://www.keikyu.co.jp/ride/kakueki/KK37.html',
  'Two separate one-track platforms (track 1 and track 2, each on the west face), three gate halls joined only by the platforms, the JR transfer gate, lifts in the north and central halls and none in the south hall. Plan dated 30 March 2023.',
  terms.keikyu,
  '2023-03-30',
);
export const sotetsuMap = official(
  'sotetsu-map',
  '相模鉄道',
  '横浜駅 構内図',
  'https://www.sotetsu.co.jp/train/stations/yokohama/',
  '2F terminal with four platforms and three tracks, 2F and 1F gates, the Gobangai gate (10:00–22:00), stairs from every platform to 1F, the paid lift on the track 3 alighting platform and the public ways to the B1F passages. The page dates the plan August 2026. The site switches to machine-translated Chinese, which is not used here.',
  terms.sotetsu,
  '2026-08',
);
export const subwayMap = official(
  'subway-map',
  '横浜市交通局',
  'ブルーライン 横浜駅 駅情報・構内図',
  'https://navi.hamabus.city.yokohama.lg.jp/koutuu/pc/detail/Station?id=00000838',
  'B20, the B3F island platform, the B2F paid hall with two gates, the lift from B2F to B1F and Exit 5, the ramp at Exit 3 and Exits 1–10.',
  terms.subway,
);
export const cityMap = official(
  'city-map',
  '横浜市',
  '横浜駅構内案内図',
  'https://www.city.yokohama.lg.jp/kurashi/machizukuri-kankyo/kotsu/tetsudo/saku-seibi/yokoturo.html',
  'Joint plan of all six operators, dated March 2024 (page updated 28 January 2025): relative position of the tracks and the three B1F passages, exits, public lift stops and English names. The city owns the North and South passages.',
  terms.city,
  '2024-03',
);
export const cityZh = official(
  'city-zh',
  '横滨市',
  '市营巴士、地铁（简体中文）',
  'https://www.city.yokohama.lg.jp/lang/residents/zh-s/bus-subway/default20200310.html',
  'Simplified Chinese wording printed by the city: 市营地铁, 蓝线, 换乘.',
  terms.city,
);
export const transferGuide = official(
  'ecomo-transfer',
  '交通エコロジー・モビリティ財団',
  'バリアフリー乗り換え案内 横浜駅',
  'https://www.ecomo.or.jp/barrierfree/transfer/yokohama/',
  'Step-free walking directions for every ordered pair of operators, as of November 2025. JR and Keikyu change inside the gates; every other pair leaves one gate and enters another, except the through platform shared by Tokyu and the Minatomirai Line.',
  terms.ecomo,
  '2025-11',
);
export const accessGuide = official(
  'ecomo-station',
  '交通エコロジー・モビリティ財団',
  'らくらくおでかけネット 横浜駅',
  'https://www.ecomo-rakuraku.jp/ja/station/横浜/',
  'Platform form, platform doors (JR tracks 5–10 have none), lift stops and hours for each operator. Station diagram dated May 2026.',
  terms.ecomo,
  '2026-05',
);
export const doorDates = {
  id: 'sk:source:yokohama:door-dates',
  title: '横浜駅',
  publisher: 'ウィキペディア日本語版',
  url: 'https://ja.wikipedia.org/wiki/横浜駅',
  retrievedAt: checkedAt,
  sourceDate: null,
  license: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.ja',
  commercialUse: 'conditional',
  redistribution: 'conditional',
  shareAlike: true,
  attributionText: '「横浜駅」『フリー百科事典 ウィキペディア日本語版』',
  notes:
    'Used for the first day of platform-door operation only; the article cites each operator’s notice for it, and those notices were not opened one by one. That the doors exist today comes from the accessibility guide.',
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
  notes: 'Station codes and platform-line midpoints of the six operators.',
} satisfies SourceRecord;

export const operatorMaps: Record<YokohamaOperator, SourceRecord> = {
  'jr-east': jrMap,
  tokyu: tokyuMap,
  'yokohama-minatomirai': minatomiraiMap,
  keikyu: keikyuMap,
  sotetsu: sotetsuMap,
  'yokohama-subway': subwayMap,
};

function officialLink(
  operator: YokohamaOperator,
  source: SourceRecord,
  kind: StationExternalLink['kind'],
  label: LocalizedNames,
  url = source.url,
): StationExternalLink {
  return {
    kind,
    label,
    url: url ?? '',
    operatorId: operatorId(operator),
    stationId: stationId(operator),
    sourceId: source.id,
  };
}

/**
 * Keikyu asks for links to its home page. Sotetsu asks to be told before anyone links to its site,
 * so it has no passenger link yet; its plan is cited in `sources` only.
 */
export const externalLinks = [
  officialLink(
    'jr-east',
    jrTimetable,
    'official_timetable',
    names('JR東日本 時刻表', 'JR East timetable', 'JR东日本时刻表'),
  ),
  officialLink(
    'jr-east',
    jrMap,
    'official_floor_map',
    names('JR東日本 構内図', 'JR East station map', 'JR东日本站内图'),
  ),
  officialLink(
    'tokyu',
    tokyuMap,
    'official_floor_map',
    names('東急電鉄 構内図', 'Tokyu station map', '东急电铁站内图'),
  ),
  officialLink(
    'yokohama-minatomirai',
    minatomiraiMap,
    'official_floor_map',
    names('みなとみらい線 構内図', 'Minatomirai Line station map', '港未来线站内图'),
  ),
  officialLink(
    'keikyu',
    keikyuMap,
    'operator_info',
    names('京急電鉄 公式サイト', 'Keikyu official site', '京急官方网站'),
    'https://www.keikyu.co.jp/',
  ),
  officialLink(
    'yokohama-subway',
    subwayMap,
    'official_floor_map',
    names('市営地下鉄 構内図', 'Municipal Subway station map', '市营地铁站内图'),
  ),
];

export const sources: SourceRecord[] = [
  ksjSource,
  cityMap,
  cityZh,
  jrMap,
  jrInfo,
  jrTimetable,
  tokyuMap,
  minatomiraiMap,
  minatomiraiZh,
  keikyuMap,
  sotetsuMap,
  subwayMap,
  transferGuide,
  accessGuide,
  doorDates,
];
