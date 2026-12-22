import type { FareCityZone, SkId } from '@senkiro/contracts';
import { makeLocalizedNames } from '@senkiro/contracts';
import { LONG_DISTANCE_RULES, LONG_DISTANCE_SOURCES, ruleSourceId } from './rules.ts';
import {
  CITY_ZONE_STATIONS,
  SPECIAL_AREA_STATIONS,
  SUBURBAN_AREA_STATIONS,
} from './station-tables.ts';

export type StationId = SkId<'station'>;

/** Parses a table of `station-tables.ts` into station IDs and their Japanese names. */
export function parseStationTable(table: string): Map<StationId, string> {
  const stations = new Map<StationId, string>();
  for (const line of table.split('\n')) {
    if (line === '' || line.startsWith('#')) {
      continue;
    }
    for (const entry of line.split(' ')) {
      const [name = '', ids = ''] = entry.split('=');
      for (const id of ids.split(',')) {
        stations.set(`sk:station:${id}` as StationId, name);
      }
    }
  }
  return stations;
}

/**
 * Stations that two JR companies share under one name but with an ID each (JR East and JR Central
 * at Tokyo). A route may change company there without a gap.
 */
const SHARED_STATIONS: readonly (readonly [string, string])[] = [
  ['jp:ksj-000495', 'jp:ksj-000496'], // 中小国
  ['jp:ksj-000531', 'jp:ksj-000532'], // 新青森
  ['jp:ksj-001643', 'jp:ksj-001644'], // 上越妙高
  ['jp:ksj-001821', 'jp:ksj-001822'], // 南小谷
  ['jp:ksj-002200', 'jp:ksj-002201'], // 猪谷
  ['jp:ksj-002616', 'jp:ksj-002617'], // 塩尻
  ['jp:ksj-002776', 'jp:ksj-002777'], // 辰野
  ['jp:ksj-003867', 'jp:ksj-003869'], // 甲府
  ['jp:ksj-004297', 'kanto:jr-east-musashi-kosugi'], // 武蔵小杉
  ['jp:ksj-004504', 'kanto:jr-central-shin-yokohama'], // 新横浜
  ['jp:ksj-005157', 'kanto:jr-east-kozu'], // 国府津
  ['jp:ksj-006437', 'jp:ksj-006438'], // 亀山
  ['jp:ksj-007919', 'jp:ksj-007920'], // 児島
  ['jp:ksj-008630', 'jp:ksj-008631'], // 下関
  ['jp:ksj-008682', 'jp:ksj-008683'], // 小倉
  ['jp:ksj-008874', 'jp:ksj-008875'], // 新宮
  ['jp:ksj-009030', 'jp:ksj-009034'], // 博多
  ['kanto:jr-central-atami', 'kanto:jr-east-atami'],
  ['kanto:jr-central-odawara', 'kanto:jr-east-odawara'],
  ['kanto:jr-central-shinagawa', 'kanto:jr-east-shinagawa'],
  ['kanto:jr-central-tokyo', 'kanto:jr-east-tokyo'],
  ['kansai:jr-central-ksj-005075', 'kansai:jr-west-maibara'],
  ['kansai:jr-central-kyoto', 'kansai:jr-west-kyoto'],
  ['kansai:jr-central-shinosaka', 'kansai:jr-west-shinosaka'],
];

export const SHARED_STATION_IDS: readonly (readonly [StationId, StationId])[] = SHARED_STATIONS.map(
  ([a, b]) => [`sk:station:${a}` as StationId, `sk:station:${b}` as StationId],
);

const canonicalIds = new Map<string, StationId>(SHARED_STATION_IDS);

/** One ID per physical JR station, whichever company's ID is given. */
export function placeOf(stationId: StationId): StationId {
  return canonicalIds.get(stationId) ?? stationId;
}

export function samePlace(a: StationId, b: StationId): boolean {
  return placeOf(a) === placeOf(b);
}

/** A set of physical stations: membership ignores which company's ID is used. */
export interface PlaceSet {
  has(stationId: StationId): boolean;
  readonly size: number;
}

export function placeSet(ids: Iterable<StationId>): PlaceSet {
  const places = new Set<StationId>();
  for (const id of ids) {
    places.add(placeOf(id));
  }
  return { has: (id) => places.has(placeOf(id)), size: places.size };
}

/** Named stations that single articles refer to. Checked against the national catalogue. */
export const RULE_STATIONS = {
  東京: 'sk:station:kanto:jr-east-tokyo',
  品川: 'sk:station:kanto:jr-east-shinagawa',
  横浜: 'sk:station:kanto:jr-east-yokohama',
  大久保: 'sk:station:jp:ksj-003604',
  三河島: 'sk:station:kanto:jr-east-mikawashima',
  北赤羽: 'sk:station:jp:ksj-003130',
  亀戸: 'sk:station:jp:ksj-003641',
  大井町: 'sk:station:jp:ksj-004207',
  西大井: 'sk:station:kanto:jr-east-nishi-oi',
  赤羽: 'sk:station:kanto:jr-east-akabane',
  川口: 'sk:station:kanto:jr-east-kawaguchi',
  八丁堀: 'sk:station:jp:ksj-003800',
  蘇我: 'sk:station:jp:ksj-004281',
  綾瀬: 'sk:station:kanto:jr-east-ayase',
  北千住: 'sk:station:kanto:jr-east-kita-senju',
  岐阜羽島: 'sk:station:jp:ksj-005065',
  新神戸: 'sk:station:kansai:jr-west-ksj-007054',
  神戸: 'sk:station:kansai:jr-west-kobe',
  三ノ宮: 'sk:station:kansai:jr-west-sannomiya',
  元町: 'sk:station:kansai:jr-west-ksj-007160',
  新長田: 'sk:station:kansai:jr-west-ksj-007386',
  西明石: 'sk:station:kansai:jr-west-ksj-007307',
  相生: 'sk:station:jp:ksj-006552',
  新横浜: 'sk:station:kanto:jr-central-shin-yokohama',
  熱海: 'sk:station:kanto:jr-east-atami',
  名古屋: 'sk:station:jp:ksj-005447',
  京都: 'sk:station:kansai:jr-west-kyoto',
  米原: 'sk:station:kansai:jr-west-maibara',
  大阪: 'sk:station:kansai:jr-west-osaka',
  新大阪: 'sk:station:kansai:jr-west-shinosaka',
  北新地: 'sk:station:kansai:jr-west-kitashinchi',
  加島: 'sk:station:kansai:jr-west-ksj-006935',
  尼崎: 'sk:station:kansai:jr-west-ksj-006918',
  姫路: 'sk:station:kansai:jr-west-himeji',
  日根野: 'sk:station:kansai:jr-west-ksj-008072',
  りんくうタウン: 'sk:station:kansai:jr-west-ksj-007996',
  関西空港: 'sk:station:kansai:jr-west-ksj-007958',
  南千歳: 'sk:station:jp:ksj-000353',
  新千歳空港: 'sk:station:jp:ksj-000357',
  児島: 'sk:station:jp:ksj-007920',
  宇多津: 'sk:station:jp:ksj-008252',
  田吉: 'sk:station:jp:ksj-009964',
  宮崎空港: 'sk:station:jp:ksj-009968',
  新下関: 'sk:station:jp:ksj-008577',
  下関: 'sk:station:jp:ksj-008631',
  小倉: 'sk:station:jp:ksj-008683',
  博多: 'sk:station:jp:ksj-009030',
} as const satisfies Record<string, StationId>;

const CITY_ZONES: readonly (readonly [keyof typeof CITY_ZONE_STATIONS, string, string, string])[] =
  [
    ['city-zone:tokyo', '東京', '東京都区内', 'Tokyo 23 wards'],
    ['city-zone:yokohama', '横浜', '横浜市内', 'Yokohama city'],
    ['city-zone:nagoya', '名古屋', '名古屋市内', 'Nagoya city'],
    ['city-zone:kyoto', '京都', '京都市内', 'Kyoto city'],
    ['city-zone:osaka', '大阪', '大阪市内', 'Osaka city'],
    ['city-zone:kobe', '神戸', '神戸市内', 'Kobe city'],
    ['city-zone:hiroshima', '広島', '広島市内', 'Hiroshima city'],
    ['city-zone:kitakyushu', '小倉', '北九州市内', 'Kitakyushu city'],
    ['city-zone:fukuoka', '博多', '福岡市内', 'Fukuoka city'],
    ['city-zone:sendai', '仙台', '仙台市内', 'Sendai city'],
    ['city-zone:sapporo', '札幌', '札幌市内', 'Sapporo city'],
  ];

function idOf(stations: ReadonlyMap<StationId, string>, name: string): StationId {
  for (const [id, stationName] of stations) {
    if (stationName === name) {
      return id;
    }
  }
  throw new Error(`Station table has no ${name}.`);
}

function zone(
  zoneTag: string,
  kind: FareCityZone['kind'],
  [ja, en]: readonly [string, string],
  centralStationId: StationId,
  stationIds: StationId[],
): FareCityZone {
  const rule = kind === 'yamanote_loop' ? 'yamanoteZone' : 'cityZone';
  const { articleRef, source } = LONG_DISTANCE_RULES[rule];
  return {
    zoneTag,
    kind,
    names: makeLocalizedNames({ ja, en }),
    centralStationId,
    stationIds,
    moreThanKm: kind === 'yamanote_loop' ? 100 : 200,
    upToKm: kind === 'yamanote_loop' ? 200 : null,
    articleRef,
    officialUrl: LONG_DISTANCE_SOURCES[source].url,
    provenance: {
      sourceIds: [ruleSourceId(rule)],
      dataNature: 'manual-verified',
      lastVerifiedAt: '2026-12-22',
      note: 'Station list compared with the drawings printed in the article.',
    },
    validFrom: null,
    validTo: null,
  };
}

/** Article 86: the eleven designated cities, in the order of the article. */
export const DESIGNATED_CITY_ZONES: readonly FareCityZone[] = CITY_ZONES.map(
  ([tag, central, ja, en]) => {
    const stations = parseStationTable(CITY_ZONE_STATIONS[tag]);
    return zone(tag, 'designated_city', [ja, en], idOf(stations, central), [...stations.keys()]);
  },
);

export const TOKYO_ZONE = DESIGNATED_CITY_ZONES[0] as FareCityZone;

/** Yokohama counts from Shin-Yokohama when the Tokaido Shinkansen is boarded or left there. */
export const YOKOHAMA_SHINKANSEN_ZONE: FareCityZone = {
  ...(DESIGNATED_CITY_ZONES[1] as FareCityZone),
  centralStationId: RULE_STATIONS.新横浜,
};

/** The thick line of figure (1): the loop and Chūō Line Yoyogi–Kanda/Akihabara. */
const YAMANOTE_ZONE_NAMES =
  '東京 神田 秋葉原 御徒町 上野 鶯谷 日暮里 西日暮里 田端 駒込 巣鴨 大塚 池袋 目白 高田馬場 新大久保 新宿 代々木 原宿 渋谷 恵比寿 目黒 五反田 大崎 品川 高輪ゲートウェイ 田町 浜松町 新橋 有楽町 千駄ヶ谷 信濃町 四ツ谷 市ヶ谷 飯田橋 水道橋 御茶ノ水'.split(
    ' ',
  );

const tokyoStations = parseStationTable(CITY_ZONE_STATIONS['city-zone:tokyo']);

function tokyoPlaces(names: readonly string[]): StationId[] {
  return [...tokyoStations].flatMap(([id, name]) => (names.includes(name) ? [id] : []));
}

/** Article 70: the network drawn in thick lines, up to Shinagawa, Yoyogi, Akabane and Kinshichō. */
export const CENTRAL_TOKYO_NETWORK: PlaceSet = placeSet(
  tokyoPlaces([
    ...YAMANOTE_ZONE_NAMES,
    ...'板橋 十条 赤羽 上中里 王子 東十条 尾久 浅草橋 両国 錦糸町 新日本橋 馬喰町'.split(' '),
  ]),
);

/** Article 87. */
export const YAMANOTE_ZONE: FareCityZone = zone(
  'city-zone:tokyo-yamanote',
  'yamanote_loop',
  ['東京山手線内', 'Yamanote loop area'],
  RULE_STATIONS.東京,
  tokyoPlaces(YAMANOTE_ZONE_NAMES),
);

export const FARE_CITY_ZONES: readonly FareCityZone[] = [...DESIGNATED_CITY_ZONES, YAMANOTE_ZONE];

export type SuburbanAreaTag = keyof typeof SUBURBAN_AREA_STATIONS;

/** Article 156 (2). Conventional lines only; see `isInsideSuburbanArea` for the Shinkansen. */
export const SUBURBAN_AREAS: ReadonlyMap<SuburbanAreaTag, PlaceSet> = new Map(
  Object.entries(SUBURBAN_AREA_STATIONS).map(([tag, table]) => [
    tag as SuburbanAreaTag,
    placeSet(parseStationTable(table).keys()),
  ]),
);

/** Article 78 (2): the urban section around Osaka. */
export const OSAKA_URBAN_SECTION: PlaceSet = placeSet(
  parseStationTable(SPECIAL_AREA_STATIONS['osaka-urban']).keys(),
);

/** Article 140 (1) (2): conventional lines around Nagoya with an accessibility charge. */
export const NAGOYA_ACCESSIBILITY_SECTION: PlaceSet = placeSet(
  parseStationTable(SPECIAL_AREA_STATIONS['nagoya-accessibility']).keys(),
);
