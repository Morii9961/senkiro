import type { LocalizedNames, SkId, SourceRecord, StationExternalLink } from '@senkiro/contracts';
import { hubModel, ksjRecord, names, reserved, sourceRegistry } from '../hub-kit/hub-model.ts';

export const checkedAt = '2026-12-23';
export const complexId = 'sk:complex:kansai:kobe-sannomiya';
export const wardOrCity = '神戸市中央区';

export type SannomiyaOperator = 'jr-west' | 'hankyu' | 'hanshin' | 'kobe-subway' | 'port-liner';
/** Kobe's subway has two stations with separate gates here, so it owns two paid areas. */
export type SannomiyaStation = SannomiyaOperator | 'kobe-subway-kaigan';

const nationalOperators: Partial<Record<SannomiyaOperator, SkId<'operator'>>> = {
  'kobe-subway': 'sk:operator:jp:ksj-7657ae3add',
  'port-liner': 'sk:operator:jp:ksj-61d8b48a97',
};
export const operatorId = (operator: SannomiyaOperator): SkId<'operator'> =>
  nationalOperators[operator] ?? `sk:operator:jp:${operator}`;

/** The Kansai registry has the first three; the rest exist only in the national station table. */
export const stationIds: Record<SannomiyaStation, SkId<'station'>> = {
  'jr-west': 'sk:station:kansai:jr-west-sannomiya',
  hankyu: 'sk:station:kansai:hankyu-kobe-sannomiya',
  hanshin: 'sk:station:kansai:hanshin-kobe-sannomiya',
  'kobe-subway': 'sk:station:jp:ksj-007115',
  'kobe-subway-kaigan': 'sk:station:jp:ksj-007139',
  'port-liner': 'sk:station:jp:ksj-007108',
};

/**
 * No operator page in Simplified Chinese was found. Generic words follow the other hubs (检票口,
 * 站台, 出入口), 港湾人工岛线 is printed on the Port Liner station's own sign, and proper names
 * without a checked translation keep their Japanese form.
 */
export const { entity, level, sector } = hubModel({
  hub: 'sannomiya',
  complexId,
  checkedAt,
  floors: {
    B3F: { ordinal: -3, label: names('地下3階', 'B3F', 'B3F') },
    B2F: { ordinal: -2, label: names('地下2階', 'B2F', 'B2F') },
    B1F: { ordinal: -1, label: names('地下1階', 'B1F', 'B1F') },
    '1F': { ordinal: 0, label: names('1階', '1F', '1F') },
    '2F': { ordinal: 1, label: names('2階', '2F', '2F') },
    '3F': { ordinal: 2, label: names('3階', '3F', '3F') },
  },
  stations: stationIds,
});

const { official, article, openStreetMap } = sourceRegistry('sannomiya', checkedAt);

const cityTerms = reserved('https://www.city.kobe.lg.jp/a57337/homepage/rule.html');
const hankyuTerms = reserved('https://www.hankyu.co.jp/sitepolicy/index.html');
const subwayFiles =
  'https://kotsu.city.kobe.lg.jp/wp-content/uploads/5zce5zyw5lil6yme6aef44oa44o844k4/6aef5qel5yaf44o744oq44oq44ki44ov44oq44o85qgi5yaf5zuz';

export const hankyuMap = official(
  'hankyu-map',
  '阪急電鉄',
  '神戸三宮駅 構内図',
  'https://www.hankyu.co.jp/station/pdf/map/sannomiya.pdf',
  'Two island platforms numbered 1–4 around three tracks, the West and East gates with separate paid halls, lifts from the east hall to both platforms, the building lift from the gate floor to street and underground, and exits HW1, HW2 and HE1–HE4. Floors are named, not numbered. Dated January 2026.',
  hankyuTerms,
  '2026-01',
);
export const hanshinMap = official(
  'hanshin-map',
  '阪神電気鉄道',
  '神戸三宮駅 構内案内図',
  'https://www.hanshin.co.jp/uploads/guidemap/sannomiya.pdf',
  'B1F West and East gates, B2F platforms 1–3 joined at the west end, lifts and their hours, steps between the two gates, and the temporary stairs to JR during the station-building works. State of 31 December 2025.',
  reserved('https://www.hanshin.co.jp/terms/'),
  '2025-12-31',
);
export const seishinMap = official(
  'seishin-map',
  '神戸市交通局',
  '三宮駅（S03）構内ご案内図',
  `${subwayFiles}/6aef5qel5yaf44o744oq44oq44ki44ov44oq44o85qgi5yaf5zuz/6aef5qel5yaf5zuz/s03_2025-1212-3000x1637.jpg`,
  'B1F West and East gates and the passage between them, track 1 on B2F, track 2 on B3F, escalators and stairs between each pair of floors, and the exits. The file name carries 12 December 2025; the plan itself is undated.',
  reserved(null),
);
export const seishinAccess = official(
  'seishin-access',
  '神戸市交通局',
  '三宮駅（S03）バリアフリーご案内図',
  `${subwayFiles}/44oq44oq44ki44ov44oq44o85qgi5yaf5zuz/s03ud-2025_0717-scaled.jpg`,
  'Step-free routes: one lift per gate that stops at both platforms, the level passage between the gates, and lifts at East Exits 3, 7 (9:30–23:30) and 8 and at the Hankyu connection. The route towards Hanshin leaves the plan at its edge.',
  reserved(null),
);
export const seishinStation = official(
  'seishin-station',
  '神戸市交通局',
  '三宮駅 駅情報',
  'https://kotsu.city.kobe.lg.jp/subway/timetable1/sannomiya/',
  'States that the two gates are on B1, track 1 toward Shin-Kobe is on B2 and track 2 toward Kencho-mae is on B3.',
  reserved(null),
);
export const kaiganMap = official(
  'kaigan-map',
  '神戸市交通局',
  '三宮・花時計前駅（K01）構内ご案内図・バリアフリーご案内図',
  `${subwayFiles}/6aef5qel5yaf5zuz/k01-2025_0918-scaled.jpg`,
  'One gate, one island platform with tracks 1 and 2, a platform lift, a street lift, exits 1–4 and the slopes towards Santica. The step-free edition was read as well.',
  reserved(null),
);
export const kaiganStation = official(
  'kaigan-station',
  '神戸市交通局',
  '三宮・花時計前駅 駅情報',
  'https://kotsu.city.kobe.lg.jp/subway/timetable1/sannomiya-hanadokeimae/',
  'States one gate on B1 and both tracks on B2, all trains toward Kyukyoryuchi-Daimarumae.',
  reserved(null),
);
export const portLinerStation = official(
  'port-liner-station',
  '神戸新交通',
  '三宮駅（P01）',
  'https://www.knt-liner.co.jp/station/p01/',
  'Gate and concourse on 2F, platform on 3F, and photographs of the gate, the deck and the lift beside it.',
  reserved(null),
);
export const cityMap = official(
  'city-access-plan',
  '神戸市',
  '道路特定事業計画 三宮地区 駅周辺詳細図',
  'https://www.city.kobe.lg.jp/documents/13730/dourotokuteijigyoukeikaku_sannnomiya.pdf',
  'Deck, street and underground sheets with numbered lifts and step-free routes between the stations. It also draws the JR station building and bus terminal that are still under construction; those parts are not modelled.',
  cityTerms,
);
export const wardAccess = official(
  'ward-office-access',
  '神戸市中央区',
  'JR三ノ宮駅からお越しの方',
  'https://www.city.kobe.lg.jp/d49614/kuyakusho/chuoku/madoguchi/access/access_detail.html',
  'Walking directions from the JR West Gate: stairs with an escalator down to the Santica side, or a slope and then a lift to 1F.',
  cityTerms,
);
export const accessGuide = official(
  'ecomo-map',
  '交通エコロジー・モビリティ財団',
  'らくらくおでかけネット 三ノ宮駅・三宮駅・三宮・花時計前駅 構内図',
  'https://www.ecomo-rakuraku.jp/static/stationmap/map/26375.gif',
  'JR Central and East gates on 1F with one shared concourse and two platform lifts, the JR West Gate and the Hankyu East Gate on 2F, and the Port Liner gate on 2F. Undated and older than 2018: it still shows a terminal building that has been demolished.',
  reserved('https://www.ecomo-rakuraku.jp/ja/info/rule.html', 'no'),
);
export const jrNews = official(
  'kobe-shimbun-jr-west-gate',
  '神戸新聞NEXT',
  'JR三ノ宮駅の西口改札、来年2月3～28日は「出口専用」に　エスカレーター工事で',
  'https://www.kobe-np.co.jp/news/economy/202412/0018467048.shtml',
  'Only the opening summary was read: escalators link the JR West Gate and the platforms, and they were due for renewal in February 2025.',
  reserved('https://www.kobe-np.co.jp/corporate/help/sitepolicy/copyright.shtml'),
  '2024-12-20',
);
export const jrArticle = article(
  'wikipedia-jr',
  '三ノ宮駅',
  'Three gates, with the Central and East gates joined inside, tracks 1–4 with their directions, and the first day of the rope-type platform fences on each track. The press releases it cites were not opened one by one.',
);
export const hankyuArticle = article(
  'wikipedia-hankyu',
  '神戸三宮駅 (阪急)',
  'The middle track is shared by platforms 2 and 3, and the first day of platform-door operation at each platform.',
);
export const hanshinArticle = article(
  'wikipedia-hanshin',
  '神戸三宮駅 (阪神)',
  'Platform 2 is a bay track with boarding on the north side and arrivals on the south side; first day of platform doors on each track.',
);
export const seishinArticle = article(
  'wikipedia-seishin',
  '三宮駅 (神戸市営地下鉄)',
  'Platform doors since 3 March 2018, and the change to the Kaigan Line outside the gates within 90 minutes on one ticket.',
);
export const kaiganArticle = article(
  'wikipedia-kaigan',
  '三宮・花時計前駅',
  'Where exits 1–4 lead. It calls the gate floor a basement mezzanine, against the operator’s B1.',
);
export const portLinerArticle = article(
  'wikipedia-port-liner',
  '三宮駅 (神戸新交通)',
  'Full-height platform doors since the opening in 1981, the buffers inside the station, and the escalator link to the JR East Gate.',
);
export const osm = openStreetMap(
  'https://www.openstreetmap.org/#map=18/34.6942/135.1950',
  'Read once through the Overpass API: which side of each platform a track number is on. No geometry was copied.',
);
export const ksjSource = ksjRecord(
  checkedAt,
  'Station codes and platform-line midpoints of the six stations.',
);

export const operatorSources: Record<SannomiyaOperator, SourceRecord> = {
  'jr-west': cityMap,
  hankyu: hankyuMap,
  hanshin: hanshinMap,
  'kobe-subway': seishinStation,
  'port-liner': portLinerStation,
};

function officialLink(
  operator: SannomiyaOperator,
  station: SannomiyaStation,
  source: SourceRecord,
  kind: StationExternalLink['kind'],
  label: LocalizedNames,
): StationExternalLink {
  return {
    kind,
    label,
    url: source.url ?? '',
    operatorId: operatorId(operator),
    stationId: stationIds[station],
    sourceId: source.id,
  };
}

/** JR West answers scripts with 403, so its page was not read and is not linked. */
export const externalLinks = [
  officialLink(
    'hankyu',
    'hankyu',
    hankyuMap,
    'official_floor_map',
    names('阪急 構内図', 'Hankyu station map', '阪急站内图'),
  ),
  officialLink(
    'hanshin',
    'hanshin',
    hanshinMap,
    'official_floor_map',
    names('阪神 構内図', 'Hanshin station map', '阪神站内图'),
  ),
  officialLink(
    'kobe-subway',
    'kobe-subway',
    seishinMap,
    'official_floor_map',
    names('西神・山手線 三宮駅 構内図', 'Seishin-Yamate Line station map', '西神・山手线 站内图'),
  ),
  officialLink(
    'kobe-subway',
    'kobe-subway-kaigan',
    kaiganMap,
    'official_floor_map',
    names('海岸線 三宮・花時計前駅 構内図', 'Kaigan Line station map', '海岸线 站内图'),
  ),
];

export const sources: SourceRecord[] = [
  ksjSource,
  hankyuMap,
  hanshinMap,
  seishinMap,
  seishinAccess,
  seishinStation,
  kaiganMap,
  kaiganStation,
  portLinerStation,
  cityMap,
  wardAccess,
  accessGuide,
  jrNews,
  jrArticle,
  hankyuArticle,
  hanshinArticle,
  seishinArticle,
  kaiganArticle,
  portLinerArticle,
  osm,
];
