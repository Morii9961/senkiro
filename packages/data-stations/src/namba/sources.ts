import type { LocalizedNames, SkId, SourceRecord, StationExternalLink } from '@senkiro/contracts';
import { hubModel, ksjRecord, names, reserved, sourceRegistry } from '../hub-kit/hub-model.ts';

export const checkedAt = '2026-12-23';
export const complexId = 'sk:complex:kansai:osaka-namba';
export const wardOrCity = '大阪市中央区・浪速区';

export type NambaOperator = 'osaka-metro' | 'kintetsu' | 'hanshin' | 'jr-west' | 'nankai';
export const operatorId = (operator: NambaOperator): SkId<'operator'> =>
  `sk:operator:jp:${operator}`;

/** The Kansai registry has the first four; Nankai exists only in the national station table. */
export const stationIds: Record<NambaOperator, SkId<'station'>> = {
  'osaka-metro': 'sk:station:kansai:osaka-metro-namba',
  kintetsu: 'sk:station:kansai:kintetsu-osaka-namba',
  hanshin: 'sk:station:kansai:hanshin-osaka-namba',
  'jr-west': 'sk:station:kansai:jr-west-jr-namba',
  nankai: 'sk:station:jp:ksj-007356',
};

/**
 * Chinese names use words Osaka Metro prints in Simplified Chinese (`metroZh`): 检票口, 站台, 出入口,
 * 难波WALK, 御堂筋Grand大楼 …, or names the Kansai registry already carries. A proper name without
 * either keeps its Japanese form.
 */
export const { entity, level, sector } = hubModel({
  hub: 'namba',
  complexId,
  checkedAt,
  floors: {
    B3F: { ordinal: -3, label: names('地下3階', 'B3F', 'B3F') },
    B2F: { ordinal: -2, label: names('地下2階', 'B2F', 'B2F') },
    B1F: { ordinal: -1, label: names('地下1階', 'B1F', 'B1F') },
    'OCAT B1F': { ordinal: -0.5, label: names('OCAT 地下1階', 'OCAT B1F', 'OCAT B1F') },
    '1F': { ordinal: 0, label: names('1階', '1F', '1F') },
    '2F': { ordinal: 1, label: names('2階', '2F', '2F') },
    '3F': { ordinal: 2, label: names('3階', '3F', '3F') },
  },
  stations: stationIds,
});

const { official, article, openStreetMap } = sourceRegistry('namba', checkedAt);

const cityBase = 'https://www.city.osaka.lg.jp/toshikeikaku/cmsfiles/contents/0000369/369380/nanba';
const cityTerms = reserved('https://www.city.osaka.lg.jp/main/site_policy/0000000124.html');

export const nankaiMap = official(
  'nankai-map',
  '南海電気鉄道',
  'なんば駅 構内図',
  'https://www.nankai.co.jp/sites/default/files/2026-03/namba260328.pdf',
  'Nine platforms numbered 0–9 on 3F, the 3F North, 2F Central and 2F South gates, stairs and escalators from both 2F halls to every platform, lift stops and the step-free route. File dated 28 March 2026.',
  reserved('https://www.nankai.co.jp/terms.html'),
  '2026-03-28',
);
export const nankaiStation = official(
  'nankai-station',
  '南海電気鉄道',
  '難波駅 駅情報',
  'https://www.nankai.co.jp/traffic/station/namba.html',
  'Entry page for the station map and timetables.',
  reserved('https://www.nankai.co.jp/terms.html'),
);
export const kintetsuMap = official(
  'kintetsu-map',
  '近畿日本鉄道',
  '大阪難波駅 構内図',
  'https://www.kintetsu.co.jp/soukatsu/kounai/pdf/nanba.pdf',
  'B3F platforms 1–3, one continuous B2F paid concourse with the East and West gates, two lifts from it to the platforms, stairs and escalators, and the way to B1F at each end. Dated 14 March 2026.',
  reserved('https://www.kintetsu.co.jp/toppage/annai.html'),
  '2026-03-14',
);
export const kintetsuAccess = official(
  'kintetsu-access',
  '近畿日本鉄道',
  '大阪難波駅 バリアフリー乗換案内',
  'https://www.kintetsu.co.jp/station/station_info/pdf/Osaka-Namba_BF_01.pdf',
  'Step-free walking routes from the West Gate to Osaka Metro, Nankai and JR.',
  reserved('https://www.kintetsu.co.jp/toppage/annai.html'),
);
export const hanshinMap = official(
  'hanshin-map',
  '阪神電気鉄道',
  '大阪難波駅 構内案内図',
  'https://www.hanshin.co.jp/uploads/guidemap/osakanamba.pdf',
  'The same station drawn by the second operator: track 3 is the Hanshin Namba Line platform for Amagasaki. Dated 17 November 2025.',
  reserved('https://www.hanshin.co.jp/terms/'),
  '2025-11-17',
);
export const metroMap = official(
  'metro-map',
  'Osaka Metro',
  'なんば駅 構内図（M20・Y15・S16）',
  'https://subway.osakametro.co.jp/station_guide/station/M20_%E3%81%AA%E3%82%93%E3%81%B0_%E6%A7%8B%E5%86%85%E5%9B%B3.pdf',
  'Tracks, nine gates, exits 1–32, lifts, stairs, escalators and slopes of all three lines, the entry-only and exit-only south gates, the gate-free transfer route between the lines, and exit 26-D closed from 29 May 2022 until the end of March 2032 (planned).',
  reserved('https://www.osakametro.co.jp/site_info.php'),
);
export const metroZh = official(
  'metro-zh',
  'Osaka Metro',
  '难波站（简体中文）',
  'https://subway.osakametro.co.jp/cn/station_guide/M/m20/index.php',
  'Simplified Chinese wording printed by the operator: 难波, 御堂筋线, 四桥线, 千日前线, 开往中百舌鸟方向, 开往箕面萱野方向, 北东检票口, 15-B号出入口, 难波WALK, 近铁难波大楼, 御堂筋Grand大楼.',
  reserved('https://www.osakametro.co.jp/site_info.php'),
);
export const cityMap = official(
  'city-access-map',
  '大阪市',
  '難波地区バリアフリーマップ',
  'https://www.city.osaka.lg.jp/toshikeikaku/page/0000369380.html',
  `June 2026 edition, sheets 01 to 05-2 (${cityBase}02-3(202606).pdf and siblings): floors of every gate and platform, 34 numbered lifts with their stops and hours, gates without a platform lift, and the B2F label at the west end of the OCAT passage.`,
  cityTerms,
  '2026-06',
);
export const cityText = official(
  'city-access-text',
  '大阪市',
  '難波地区 バリアフリー情報（テキスト版）',
  `${cityBase}(202508).docx`,
  'Step-by-step walking directions between every pair of stations, surveyed on 25 August and 3 September 2025. Names the floor at each lift and the slopes on the way.',
  cityTerms,
  '2025-08',
);
export const accessGuide = official(
  'ecomo-station',
  '交通エコロジー・モビリティ財団',
  'らくらくおでかけネット なんば駅・大阪難波駅',
  'https://www.ecomo-rakuraku.jp/static/stationmap/pdf/25984.pdf',
  'Floor diagram dated October 2023 and station pages: platform doors on both tracks of all three Osaka Metro lines; no platform-door record for Kintetsu.',
  reserved('https://www.ecomo-rakuraku.jp/ja/info/rule.html', 'no'),
  '2023-10',
);
export const metroArticle = article(
  'wikipedia-metro',
  '難波駅 (Osaka Metro)',
  'First day of platform-door operation on each line, the separate Midosuji platform 2 opened in 1987, and the exit-only North West Gate. The notices the article cites were not opened one by one.',
);
export const nankaiArticle = article(
  'wikipedia-nankai',
  '難波駅 (南海)',
  'Use of platforms 0, 1, 8 and 9, the shared tracks 0/1 and 8/9, platform doors on track 1, South Gate hours, and the exits below each gate.',
);
export const jrArticle = article(
  'wikipedia-jr',
  'JR難波駅',
  'Two island platforms with four tracks built as a through station, and the usual use of tracks 1·2 and 3·4.',
);
export const osm = openStreetMap(
  'https://www.openstreetmap.org/#map=17/34.6652/135.4990',
  'Read once through the Overpass API: which side of each platform a track number is on. Confirms JR tracks 1–4 from east to west and Nankai platforms 0–9 from east to west. No geometry was copied.',
);
export const ksjSource = ksjRecord(
  checkedAt,
  'Station codes and platform-line midpoints of the five operators.',
);

export const operatorSources: Record<NambaOperator, SourceRecord> = {
  'osaka-metro': metroMap,
  kintetsu: kintetsuMap,
  hanshin: hanshinMap,
  'jr-west': cityMap,
  nankai: nankaiMap,
};

function officialLink(
  operator: NambaOperator,
  source: SourceRecord,
  kind: StationExternalLink['kind'],
  label: LocalizedNames,
): StationExternalLink {
  return {
    kind,
    label,
    url: source.url ?? '',
    operatorId: operatorId(operator),
    stationId: stationIds[operator],
    sourceId: source.id,
  };
}

/** JR West answers scripts with 403, so its page was not read and is not linked. */
export const externalLinks = [
  officialLink(
    'osaka-metro',
    metroMap,
    'official_floor_map',
    names('Osaka Metro 構内図', 'Osaka Metro station map', '大阪地铁站内图'),
  ),
  officialLink(
    'kintetsu',
    kintetsuMap,
    'official_floor_map',
    names('近鉄 構内図', 'Kintetsu station map', '近铁站内图'),
  ),
  officialLink(
    'hanshin',
    hanshinMap,
    'official_floor_map',
    names('阪神 構内図', 'Hanshin station map', '阪神站内图'),
  ),
  officialLink(
    'nankai',
    nankaiMap,
    'official_floor_map',
    names('南海 構内図', 'Nankai station map', '南海站内图'),
  ),
];

export const sources: SourceRecord[] = [
  ksjSource,
  metroMap,
  metroZh,
  kintetsuMap,
  kintetsuAccess,
  hanshinMap,
  nankaiMap,
  cityMap,
  cityText,
  accessGuide,
  metroArticle,
  nankaiArticle,
  jrArticle,
  osm,
];
