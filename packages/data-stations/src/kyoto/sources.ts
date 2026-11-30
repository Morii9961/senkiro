import type {
  BaseEntity,
  EntityIdPrefix,
  LocalizedNames,
  SkId,
  SourceRecord,
  StationExternalLink,
} from '@senkiro/contracts';

export const checkedAt = '2026-11-28';
/** P1-S4 fact re-check (see docs/dispatch/reports/p1-s4-station-polish.md §M1). */
export const recheckedAt = '2026-11-30';
export const complexId = 'sk:complex:kansai:kyoto';
export const wardOrCity = '京都市下京区';

export type KyotoOperator = 'jr-west' | 'jr-central' | 'kintetsu' | 'kyoto-subway';

export const operatorId = (operator: KyotoOperator): SkId<'operator'> =>
  `sk:operator:jp:${operator}`;
export const stationId = (operator: KyotoOperator): SkId<'station'> =>
  `sk:station:kansai:${operator}-kyoto`;
export const lineId = (slug: string): SkId<'line'> => `sk:line:kansai:${slug}`;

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

function official(
  slug: string,
  publisher: string,
  title: string,
  url: string,
  notes: string,
  sourceDate: string | null = null,
) {
  return {
    id: `sk:source:kyoto:${slug}`,
    title,
    publisher,
    url,
    retrievedAt: checkedAt,
    sourceDate,
    license: 'Publisher rights reserved. Consulted for station facts only.',
    licenseUrl: null,
    commercialUse: 'conditional',
    redistribution: 'no',
    shareAlike: false,
    attributionText: `${publisher} · ${title}`,
    notes,
  } satisfies SourceRecord;
}

export const westMap = official(
  'jr-west-map',
  'JR西日本',
  '京都駅 構内図',
  'https://eki.jr-odekake.net/premises?id=0610116',
  'Track assignments and gate/facility topology. The plan labels the subway-facing underground concourse B2F. Re-checked 2026-11-30: tracks 0, 2–10, 30–34 (34 alighting only), gate floors, the 6:50–23:00 note on the Hachijo East gate, and the paid underground passage (stairs to track 0, escalators up to the Hachijo East paid hall and the 2F East Transfer Gate).',
  '2026-01-31',
);
export const westAccess = official(
  'jr-west-access',
  'JR西日本',
  '京都駅 バリアフリー情報',
  'https://eki.jr-odekake.net/barrierfree?id=0610116',
  'Step-free gate and platform connections. This table labels the Underground East Gate B1F.',
);
export const centralMap = official(
  'jr-central-map',
  'JR東海',
  '京都駅 駅構内図',
  'https://railway.jr-central.co.jp/station-guide/shinkansen/kyoto/map.html',
  'Separate public and transfer gates and the Shinkansen concourse.',
);
export const centralAccess = official(
  'jr-central-access',
  'JR東海',
  '京都駅 バリアフリー',
  'https://railway.jr-central.co.jp/station-guide/shinkansen/kyoto/barrier-free.html',
  'Paid concourse lifts to both Shinkansen islands.',
);
export const centralCityAccess = official(
  'shinkansen-city-access',
  '京都市',
  '京都駅 バリアフリー化事業計画',
  'https://www2.city.kyoto.lg.jp/tokei/trafficpolicy/barrier/basic/kyoto/text/text06.html',
  'Identifies the 1F lift up to the Tokyo-bound Shinkansen platform and the 2F lift to the Shin-Osaka-bound platform.',
);
export const kintetsuMap = official(
  'kintetsu-map',
  '近畿日本鉄道',
  '京都駅 駅構内図',
  'https://www.kintetsu.co.jp/soukatsu/kounai/kyoto.html',
  '2F terminal tracks and accessible routes between the platforms and the Kintetsu/JR gates.',
  '2026-03-14',
);
export const kintetsuAccess = official(
  'kintetsu-access',
  '近畿日本鉄道',
  '京都線のバリアフリー施設',
  'https://www.kintetsu.co.jp/barrierfree/barrierfree_info/bf016.html',
  'Accessible routes from the Kintetsu platforms to the ticket gate.',
);
export const kintetsuNetwork = official(
  'kintetsu-network',
  '近畿日本鉄道',
  '路線図・駅情報',
  'https://www.kintetsu.co.jp/station/',
  'Kyoto terminal station number B01.',
);
export const subwayMap = official(
  'subway-map',
  '京都市交通局',
  '烏丸線 京都駅 構内図・駅情報',
  'https://www2.city.kyoto.lg.jp/kotsu/tikadia/hyperdia/menu0221.htm',
  'K11, track directions, four ticket gates, lifts and the public underpasses. Re-checked 2026-11-30 against the linked K11 station map (dated 2026-08-07): four stair-and-escalator banks between platform and concourse, every escalator marked upward, and platform lifts at Central Gate 1 and the South Gate.',
  '2024-06-18',
);
export const subwayAccess = official(
  'subway-access',
  '京都市交通局',
  '烏丸線 京都駅 駅施設',
  'https://www.city.kyoto.lg.jp/kotsu/page/0000009812.html',
  'Accessible route through Central Gate 1 and via Exit 5 or the Hachijo underground passage.',
);
export const stationBuilding = official(
  'station-building',
  '京都駅ビル',
  '京都駅ビル 行き方案内',
  'https://www.kyoto-station-building.co.jp/directions/',
  'Public concourses on the Karasuma and Hachijo sides and the 2F north–south passage.',
);

export const shinkansenDoors = official(
  'shinkansen-doors',
  'JR東海',
  '東海道新幹線 新横浜駅全ホームへの可動柵設置完了について（設置状況一覧）',
  'https://jr-central.co.jp/news/release/_pdf/000036207.pdf',
  'January 2018 release on Shin-Yokohama. Its installation list records barriers on all Kyoto tracks 11–14. It gives no Kyoto service dates.',
  '2018-01-25',
);
export const westDoors = official(
  'jr-west-doors',
  'JR西日本',
  '京都駅 2番のりば 昇降式ホーム柵',
  'https://www.westjr.co.jp/press/article/items/220224_08_fence.pdf',
  'Operating date for the track 2 platform barrier.',
  '2022-02-24',
);
export const subwayDoors = official(
  'subway-doors',
  '京都市交通局',
  '地下鉄の車両・施設',
  'https://www.city.kyoto.lg.jp/kotsu/page/0000204846.html',
  'Platform screen barriers at Kyoto Station.',
);
export const portaMap = official(
  'porta',
  '京都駅ビル',
  '京都ポルタ 地下フロアガイド',
  'https://www.kyoto-station-building.co.jp/floorguide/b1/?tenant=porta',
  'Porta east and west public passages. Built elevations are normalized in this schematic.',
);
export const busMap = official(
  'bus-plaza',
  '京都駅ビル',
  '京都駅 構内案内',
  'https://www.kyoto-station-building.co.jp/app/themes/kyoto-station-building/guidemap/pdf/station.pdf',
  'Ground-level Karasuma and Hachijo bus forecourts and pedestrian approaches.',
);
export const westTimetable = official(
  'jr-west-timetable',
  'JR西日本',
  '京都駅 時刻表',
  'https://timetable.jr-odekake.net/cgi-bin/mydia_sp.cgi?EID=0610116&EN=%EF%BF%BD%EF%BF%BD%EF%BF%BD&FN=0&MD=3',
  'Official timetable link.',
);
export const centralTimetable = official(
  'jr-central-timetable',
  'JR東海',
  '京都駅 時刻表',
  'https://railway.jr-central.co.jp/station-guide/shinkansen/kyoto/jikoku.html',
  'Official timetable link.',
);
export const kintetsuTimetable = official(
  'kintetsu-timetable',
  '近畿日本鉄道',
  '京都駅 時刻表',
  'https://eki.kintetsu.co.jp/norikae/T5?USR=PC&d=1&dw=0&pattern=A&slCode=360-0&uid=53173',
  'Official timetable link.',
);

export const westDoors34 = official(
  'jr-west-doors-3-4',
  'JR西日本',
  '京都駅 3・4番のりば 可動式ホーム柵',
  'https://www.westjr.co.jp/press/article/items/251010_00_press_homesaku_kaishi.pdf',
  'Identifies tracks 3 and 4. The FY2025 completion report confirms Kyoto work.',
);
export const westDoorsCompletion = official(
  'jr-west-doors-completion',
  'JR西日本',
  '鉄道駅バリアフリー整備状況',
  'https://www.westjr.co.jp/company/action/service/barrierfree/pdf/260624_press_tetsudoubarrier-free.pdf',
  'Reports the Kyoto Station FY2025 barrier work completed.',
);
export const westDoors5 = official(
  'jr-west-doors-5',
  'JR西日本',
  '京都駅 5番のりば 可動式ホーム柵',
  'https://www.westjr.co.jp/press/article/items/221013_01_kyouto5.pdf',
  'Track 5 service date.',
);
export const shinkansenDoorDates = official(
  'shinkansen-door-dates',
  'JR東海',
  '東海道新幹線 京都駅全ホームでの可動柵設置完了について',
  'https://jr-central.co.jp/news/release/_pdf/000028623.pdf',
  'December 2015 release. Service start for track 12 on 2015-01-15 and track 11 on 2015-03-20. Tracks 13 and 14 were scheduled (2015-12-23 and mid-March 2016); actual start dates are not confirmed here.',
  '2015-12-02',
);
export const subwayDoorDate = official(
  'subway-doors-history',
  '京都市交通局',
  '京都市交通事業の沿革',
  'https://www.city.kyoto.lg.jp/kotsu/page/0000219240.html',
  'Service date of the platform doors at Kyoto Station.',
);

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
  notes: 'The four station codes and reference coordinates follow the frozen Phase 1 registry.',
} satisfies SourceRecord;

export const operatorMaps = {
  'jr-west': westMap,
  'jr-central': centralMap,
  kintetsu: kintetsuMap,
  'kyoto-subway': subwayMap,
};

function officialLink(
  operator: KyotoOperator,
  source: typeof westMap,
  kind: StationExternalLink['kind'],
  label: LocalizedNames,
): StationExternalLink {
  return {
    kind,
    label,
    url: source.url,
    operatorId: operatorId(operator),
    stationId: stationId(operator),
    sourceId: source.id,
  };
}

export const externalLinks = [
  officialLink(
    'jr-west',
    westTimetable,
    'official_timetable',
    names('JR西日本 時刻表', 'JR West timetable', 'JR西日本时刻表'),
  ),
  officialLink(
    'jr-central',
    centralTimetable,
    'official_timetable',
    names('JR東海 時刻表', 'JR Central timetable', 'JR东海时刻表'),
  ),
  officialLink(
    'kintetsu',
    kintetsuTimetable,
    'official_timetable',
    names('近鉄 時刻表', 'Kintetsu timetable', '近铁时刻表'),
  ),
  officialLink(
    'kyoto-subway',
    subwayMap,
    'official_timetable',
    names('地下鉄 時刻表', 'Kyoto Subway timetable', '地铁时刻表'),
  ),
  officialLink(
    'jr-west',
    westMap,
    'official_floor_map',
    names('JR西日本 構内図', 'JR West station map', 'JR西日本构内图'),
  ),
  officialLink(
    'jr-west',
    westAccess,
    'accessibility_info',
    names('JR西日本 バリアフリー', 'JR West accessibility', 'JR西日本无障碍信息'),
  ),
  officialLink(
    'jr-central',
    centralMap,
    'official_floor_map',
    names('JR東海 構内図', 'JR Central station map', 'JR东海构内图'),
  ),
  officialLink(
    'jr-central',
    centralAccess,
    'accessibility_info',
    names('JR東海 バリアフリー', 'JR Central accessibility', 'JR东海无障碍信息'),
  ),
  officialLink(
    'kintetsu',
    kintetsuMap,
    'official_floor_map',
    names('近鉄 構内図', 'Kintetsu station map', '近铁构内图'),
  ),
  officialLink(
    'kintetsu',
    kintetsuAccess,
    'accessibility_info',
    names('近鉄 バリアフリー', 'Kintetsu accessibility', '近铁无障碍信息'),
  ),
  officialLink(
    'kyoto-subway',
    subwayMap,
    'official_floor_map',
    names('地下鉄 構内図', 'Subway station map', '地铁构内图'),
  ),
  officialLink(
    'kyoto-subway',
    subwayAccess,
    'accessibility_info',
    names('地下鉄 駅施設', 'Subway accessibility', '地铁无障碍信息'),
  ),
];

export const sources = [
  westMap,
  westAccess,
  centralMap,
  centralAccess,
  centralCityAccess,
  kintetsuMap,
  kintetsuAccess,
  kintetsuNetwork,
  subwayMap,
  subwayAccess,
  stationBuilding,
  shinkansenDoors,
  westDoors,
  subwayDoors,
  portaMap,
  busMap,
  westTimetable,
  centralTimetable,
  kintetsuTimetable,
  westDoors34,
  westDoorsCompletion,
  westDoors5,
  shinkansenDoorDates,
  subwayDoorDate,
  ksjSource,
];
