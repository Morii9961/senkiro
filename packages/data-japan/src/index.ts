/**
 * @senkiro/data-japan — the national display layer of the full-screen footprint map
 * (P3.5-W4-S5 stage 2).
 *
 * - `tiles/japan-national.pmtiles`: every railway line in Japan (KSJ N02-25, grey, display
 *   only) and the 47 prefecture outlines (KSJ N03-2026), built by `scripts/build-japan.ts`.
 * - The area table: all Japan → eight regions → 47 prefectures, with camera frames and
 *   label points measured from the N03 outlines.
 *
 * Nothing here is counted: completion stays on the Kansai and Kanto station catalogues
 * (decision D4). Both sources are CC BY 4.0 and must be credited wherever they are shown.
 */
import { type LocalizedNames, makeLocalizedNames, type SourceRecord } from '@senkiro/contracts';
import { KANTO_STATION_PREFECTURES } from './generated/kanto-station-prefectures.ts';
import { GENERATED_PREFECTURE_GEOMETRY, JAPAN_NATIONAL_ARCHIVE } from './generated/national.ts';

export {
  KANTO_STATION_PREFECTURE_EXCEPTIONS,
  KANTO_STATION_PREFECTURE_RULE,
  KANTO_STATION_PREFECTURE_STATS,
  KANTO_STATION_PREFECTURES,
} from './generated/kanto-station-prefectures.ts';
export { JAPAN_RAW_ARCHIVES, type JapanRawArchive } from './raw-archives.ts';
export { JAPAN_NATIONAL_ARCHIVE };

/** PMTiles layer names in `tiles/japan-national.pmtiles`. */
export const JAPAN_RAIL_LAYER = 'rail';
export const JAPAN_PREFECTURE_LAYER = 'prefectures';

export const KSJ_N02_25_SOURCE: SourceRecord = {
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
  notes:
    'All-Japan railroad sections, simplified per zoom for a grey display layer. Not used for station or segment facts; the Kansai and Kanto catalogues keep N02-24.',
};

export const KSJ_N03_2026_SOURCE: SourceRecord = {
  id: 'sk:source:jp:mlit-ksj-n03-2026',
  title: '国土数値情報（行政区域データ）N03 2026年版（2026年1月1日時点）',
  publisher: '国土交通省',
  url: 'https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html',
  retrievedAt: '2026-12-12',
  sourceDate: '2026-01-01',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/deed.ja',
  commercialUse: 'yes',
  redistribution: 'yes',
  shareAlike: false,
  attributionText:
    '「国土数値情報（行政区域データ）」（国土交通省）（https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html）をもとに SENKIRO 作成',
  notes:
    'Municipality polygons dissolved into prefecture outlines and simplified for display. Kansai municipality attribution stays on the e-Stat 2020 census boundaries.',
};

export const JAPAN_NATIONAL_SOURCES: readonly SourceRecord[] = [
  KSJ_N02_25_SOURCE,
  KSJ_N03_2026_SOURCE,
];

export type JapanRegionId =
  | 'hokkaido'
  | 'tohoku'
  | 'kanto'
  | 'chubu'
  | 'kinki'
  | 'chugoku'
  | 'shikoku'
  | 'kyushu';

export interface JapanRegion {
  readonly id: JapanRegionId;
  readonly names: LocalizedNames;
  /** Two-digit JIS prefecture codes, in code order. */
  readonly prefectureCodes: readonly string[];
}

function names(ja: string, en: string, zh: string): LocalizedNames {
  return makeLocalizedNames({ ja, en, zh });
}

const range = (from: number, to: number): string[] =>
  Array.from({ length: to - from + 1 }, (_, i) => String(from + i).padStart(2, '0'));

/**
 * The customary eight regions (北陸 inside 中部, 三重 inside 近畿). This differs from MLIT's
 * nine-way 「地方」 definition, which lists 北陸 separately, puts 新潟 in 東北 and 三重 in 中部,
 * and excludes the three metropolitan areas; the footprint uses it for orientation only.
 */
export const JAPAN_REGIONS: readonly JapanRegion[] = [
  { id: 'hokkaido', names: names('北海道', 'Hokkaido', '北海道'), prefectureCodes: ['01'] },
  { id: 'tohoku', names: names('東北', 'Tohoku', '东北'), prefectureCodes: range(2, 7) },
  { id: 'kanto', names: names('関東', 'Kanto', '关东'), prefectureCodes: range(8, 14) },
  { id: 'chubu', names: names('中部', 'Chubu', '中部'), prefectureCodes: range(15, 23) },
  {
    id: 'kinki',
    names: names('近畿（関西）', 'Kinki (Kansai)', '近畿（关西）'),
    prefectureCodes: range(24, 30),
  },
  { id: 'chugoku', names: names('中国', 'Chugoku', '中国地方'), prefectureCodes: range(31, 35) },
  { id: 'shikoku', names: names('四国', 'Shikoku', '四国'), prefectureCodes: range(36, 39) },
  {
    id: 'kyushu',
    names: names('九州・沖縄', 'Kyushu & Okinawa', '九州·冲绳'),
    prefectureCodes: range(40, 47),
  },
];

/** Japanese names as N03 spells them (the build checks each against the source). */
const PREFECTURE_NAMES: Readonly<Record<string, readonly [string, string, string]>> = {
  '01': ['北海道', 'Hokkaido', '北海道'],
  '02': ['青森県', 'Aomori', '青森县'],
  '03': ['岩手県', 'Iwate', '岩手县'],
  '04': ['宮城県', 'Miyagi', '宫城县'],
  '05': ['秋田県', 'Akita', '秋田县'],
  '06': ['山形県', 'Yamagata', '山形县'],
  '07': ['福島県', 'Fukushima', '福岛县'],
  '08': ['茨城県', 'Ibaraki', '茨城县'],
  '09': ['栃木県', 'Tochigi', '栃木县'],
  '10': ['群馬県', 'Gunma', '群马县'],
  '11': ['埼玉県', 'Saitama', '埼玉县'],
  '12': ['千葉県', 'Chiba', '千叶县'],
  '13': ['東京都', 'Tokyo', '东京都'],
  '14': ['神奈川県', 'Kanagawa', '神奈川县'],
  '15': ['新潟県', 'Niigata', '新潟县'],
  '16': ['富山県', 'Toyama', '富山县'],
  '17': ['石川県', 'Ishikawa', '石川县'],
  '18': ['福井県', 'Fukui', '福井县'],
  '19': ['山梨県', 'Yamanashi', '山梨县'],
  '20': ['長野県', 'Nagano', '长野县'],
  '21': ['岐阜県', 'Gifu', '岐阜县'],
  '22': ['静岡県', 'Shizuoka', '静冈县'],
  '23': ['愛知県', 'Aichi', '爱知县'],
  '24': ['三重県', 'Mie', '三重县'],
  '25': ['滋賀県', 'Shiga', '滋贺县'],
  '26': ['京都府', 'Kyoto', '京都府'],
  '27': ['大阪府', 'Osaka', '大阪府'],
  '28': ['兵庫県', 'Hyogo', '兵库县'],
  '29': ['奈良県', 'Nara', '奈良县'],
  '30': ['和歌山県', 'Wakayama', '和歌山县'],
  '31': ['鳥取県', 'Tottori', '鸟取县'],
  '32': ['島根県', 'Shimane', '岛根县'],
  '33': ['岡山県', 'Okayama', '冈山县'],
  '34': ['広島県', 'Hiroshima', '广岛县'],
  '35': ['山口県', 'Yamaguchi', '山口县'],
  '36': ['徳島県', 'Tokushima', '德岛县'],
  '37': ['香川県', 'Kagawa', '香川县'],
  '38': ['愛媛県', 'Ehime', '爱媛县'],
  '39': ['高知県', 'Kochi', '高知县'],
  '40': ['福岡県', 'Fukuoka', '福冈县'],
  '41': ['佐賀県', 'Saga', '佐贺县'],
  '42': ['長崎県', 'Nagasaki', '长崎县'],
  '43': ['熊本県', 'Kumamoto', '熊本县'],
  '44': ['大分県', 'Oita', '大分县'],
  '45': ['宮崎県', 'Miyazaki', '宫崎县'],
  '46': ['鹿児島県', 'Kagoshima', '鹿儿岛县'],
  '47': ['沖縄県', 'Okinawa', '冲绳县'],
};

export const PREFECTURE_NAMES_JA: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(PREFECTURE_NAMES).map(([code, [ja]]) => [code, ja]),
);

/** `[west, south, east, north]` */
export type JapanBounds = readonly [number, number, number, number];

export interface JapanPrefecture {
  readonly code: string;
  readonly names: LocalizedNames;
  readonly region: JapanRegionId;
  /**
   * Camera frame: the bounds of the outline's parts that are at least a tenth the size of
   * the largest (so Tokyo frames its mainland, not the Ogasawara islands). A view, not a
   * boundary.
   */
  readonly frame: JapanBounds;
  /** A point inside the largest part, for the map label. */
  readonly labelPoint: readonly [number, number];
}

const regionOf = new Map(
  JAPAN_REGIONS.flatMap((region) => region.prefectureCodes.map((code) => [code, region.id])),
);

// Object.entries puts integer-like keys ('10'…'47') before '01'…'09': sort by code.
export const JAPAN_PREFECTURES: readonly JapanPrefecture[] = Object.entries(PREFECTURE_NAMES)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([code, [ja, en, zh]]) => {
    const geometry = GENERATED_PREFECTURE_GEOMETRY[code];
    if (geometry === undefined) {
      throw new Error(`No generated geometry for prefecture ${code}`);
    }
    return {
      code,
      names: names(ja, en, zh),
      region: regionOf.get(code) as JapanRegionId,
      frame: geometry.frame,
      labelPoint: geometry.labelPoint,
    };
  });

function unionBounds(list: readonly JapanBounds[]): JapanBounds {
  return [
    Math.min(...list.map((b) => b[0])),
    Math.min(...list.map((b) => b[1])),
    Math.max(...list.map((b) => b[2])),
    Math.max(...list.map((b) => b[3])),
  ];
}

const prefectureByCode = new Map(JAPAN_PREFECTURES.map((item) => [item.code, item]));

export function getJapanPrefecture(code: string): JapanPrefecture | undefined {
  return prefectureByCode.get(code);
}

/** A region's camera frame: the union of its prefectures' frames. */
export function regionFrame(id: JapanRegionId): JapanBounds {
  const region = JAPAN_REGIONS.find((item) => item.id === id);
  if (region === undefined) {
    throw new Error(`Unknown region ${id}`);
  }
  return unionBounds(
    region.prefectureCodes.map((code) => (prefectureByCode.get(code) as JapanPrefecture).frame),
  );
}

/** All Japan: the union of every prefecture frame. */
export const JAPAN_FRAME: JapanBounds = unionBounds(JAPAN_PREFECTURES.map((item) => item.frame));

/**
 * Prefecture of a Kanto preview station (N03-2026 point-in-polygon, P3.5-W4-S5 stage 3), or
 * `null` when the station is within the border buffer or outside 08–14.
 */
export function getKantoStationPrefecture(stationId: string): string | null {
  return KANTO_STATION_PREFECTURES[stationId] ?? null;
}
