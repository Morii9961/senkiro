import type {
  BaseEntity,
  EntityIdPrefix,
  LocalizedNames,
  SkId,
  SourceRecord,
  StationExternalLink,
} from '@senkiro/contracts';

export const checkedAt = '2026-11-28';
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
  'Track assignments and gate/facility topology. The plan labels the subway-facing underground concourse B2F.',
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
  'K11, track directions, four ticket gates, lifts and the public underpasses.',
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
  kind: 'official_floor_map' | 'accessibility_info',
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
  kintetsuMap,
  kintetsuAccess,
  kintetsuNetwork,
  subwayMap,
  subwayAccess,
  stationBuilding,
  ksjSource,
];
