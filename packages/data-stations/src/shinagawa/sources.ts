import type {
  FareZone,
  LocalizedNames,
  SkId,
  SourceRecord,
  StationExternalLink,
} from '@senkiro/contracts';
import { createHubBuilder, names } from '../hub-kit/hub-builder.ts';

export const checkedAt = '2026-12-23';
export const complexId = 'sk:complex:kanto:shinagawa';
/** The station stands in Minato Ward, not in Shinagawa Ward. */
export const wardOrCity = '東京都港区';

export type ShinagawaOperator = 'jr-east' | 'jr-central' | 'keikyu';

/** All three stations and most lines already exist in the Kanto registry. */
export const operatorId = (operator: ShinagawaOperator): SkId<'operator'> =>
  `sk:operator:jp:${operator}`;
export const stationId = (operator: ShinagawaOperator): SkId<'station'> =>
  `sk:station:kanto:${operator}-shinagawa`;
export const lineId = (slug: string): SkId<'line'> => `sk:line:kanto:${slug}`;
/** The last segment of the operator ID; the station legend looks the zone up by it. */
export const paid = (operator: ShinagawaOperator): FareZone => `paid:${operator}`;

/** Each part of the station opens its own builder, so that one part can be replaced alone. */
export const createShinagawaBuilder = <Floor extends string>() =>
  createHubBuilder<Floor>({
    hub: 'shinagawa',
    complexId,
    checkedAt,
    stationOf: (zone) => {
      const owner = (['jr-east', 'jr-central', 'keikyu'] as const).find((o) => paid(o) === zone);
      if (!owner) {
        throw new Error(`No Shinagawa operator for ${zone}`);
      }
      return stationId(owner);
    },
  });

export type JrFloor = '1F' | '2F';
export const { entity, level, sector } = createShinagawaBuilder<JrFloor>();

export type Terms = Pick<
  SourceRecord,
  'license' | 'licenseUrl' | 'commercialUse' | 'redistribution' | 'shareAlike'
>;
export const consulted = (licenseUrl: string | null, remark = ''): Terms => ({
  license: `Publisher rights reserved. Consulted for station facts only.${remark}`,
  licenseUrl,
  commercialUse: licenseUrl ? 'conditional' : 'unknown',
  redistribution: 'no',
  shareAlike: false,
});
const jrEastTerms = consulted('https://www.jreast.co.jp/site/rules.html');
const jrCentralTerms: Terms = {
  ...consulted(
    'https://jr-central.co.jp/policy/',
    ' The policy page states no permission to reuse content.',
  ),
  commercialUse: 'unknown',
};

export function source(
  slug: string,
  publisher: string,
  title: string,
  url: string,
  notes: string,
  rights: Terms,
  sourceDate: string | null = null,
) {
  return {
    id: `sk:source:shinagawa:${slug}`,
    title,
    publisher,
    url,
    retrievedAt: checkedAt,
    sourceDate,
    ...rights,
    attributionText: `${publisher} · ${title}`,
    notes,
  } satisfies SourceRecord;
}

export const jrMap = source(
  'jr-east-map',
  'JR東日本',
  '品川駅 構内図・バリアフリー情報（1F・2F・立体図）',
  'https://www.jreast.co.jp/estation/stations/788.html',
  'Tracks 1 and 3–15 with their directions, every stair, escalator and lift A–K by floor, the named gates, the red step-free line and the areas under construction. All sheets are dated November 2026. Also draws the Shinkansen platforms and the stairs to the Keikyu gate.',
  jrEastTerms,
  '2026-11',
);
export const jrMapEn = source(
  'jr-east-map-en',
  'JR East',
  'Guide Maps for Major Stations (Shinagawa Station)',
  'https://www.jreast.co.jp/e/stations/e788.html',
  'English names: Central Gate, North Gate, Transfer to Keikyu Line, Tokaido Shinkansen Transfer (South, North), Takanawa Exit (West Exit), Extra Platform.',
  jrEastTerms,
  '2026-11',
);
export const jrTrack3 = source(
  'jr-east-track-3',
  'JR東日本 東京支社',
  '品川駅 京浜東北線（大宮方面）と山手線外回り（渋谷・新宿方面）のりかえ改善',
  'https://www.jreast.co.jp/press/2021/tokyo/20210914_to01.pdf',
  'The Yamanote Line outer loop moves from track 2 to the new track 3, which gets platform doors, and track 1 has its platform to itself, planned for 5 December 2021. Read as a search extract of the notice, not in full.',
  jrEastTerms,
  '2021-09-14',
);
export const jrCentralMap = source(
  'jr-central-map',
  'JR東海',
  '品川駅 駅構内図',
  'https://railway.jr-central.co.jp/station-guide/shinkansen/shinagawa/map.html',
  'Tokaido Shinkansen tracks 21–24, the four Shinkansen gates, one lift per platform behind the south gates, and the stairs, escalators and two lifts of the Konan Exit. The plan prints no date.',
  jrCentralTerms,
);
export const jrCentralAccess = source(
  'jr-central-access',
  'JR東海',
  '品川駅 バリアフリー',
  'https://railway.jr-central.co.jp/station-guide/shinkansen/shinagawa/barrier-free.html',
  'A lift on both platforms; up escalators only for tracks 21 and 22, down escalators only for tracks 23 and 24. The page prints no date.',
  jrCentralTerms,
);
export const accessGuide = source(
  'ecomo-shinagawa',
  '交通エコロジー・モビリティ財団',
  'らくらくおでかけネット 品川駅',
  'https://www.ecomo-rakuraku.jp/ja/station/品川',
  'Step-free ways from street to gate to platform for each operator. Platform doors on JR tracks 1, 2, 4 and 5 (track 2 is track 3 today) and on Shinkansen tracks 21, 23 and 24, a fixed fence on track 22. Station part marked as of 1 April 2019.',
  {
    license: 'No reproduction, no commercial use. Consulted for station facts only.',
    licenseUrl: 'https://www.ecomo-rakuraku.jp/ja/info/rule.html',
    commercialUse: 'no',
    redistribution: 'no',
    shareAlike: false,
  },
);
export const shinkansenDoors = source(
  'tetsudo-shinkansen-doors',
  '鉄道コム',
  '東海道新幹線の品川駅ホームドアは「超先進的」だった⁉ ついに1月から「新型タイプ」へ更新',
  'https://www.tetsudo.com/column/1724/',
  'Tracks 21 and 24 have had platform doors since the station opened in 2003. Reports JR Central’s notice of 9 December 2026: the doors of track 21 are to be replaced from January 2027.',
  consulted(null),
  '2026-12',
);
export const wikipedia = source(
  'wikipedia-ja',
  'ウィキペディア日本語版',
  '品川駅',
  'https://ja.wikipedia.org/wiki/品川駅',
  'Island and side platforms, the fact that the two JR concourses do not meet inside the gates, first days of platform doors, the end of track 2, and the history of the Keikyu station. Revision of 20 December 2026.',
  {
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.ja',
    commercialUse: 'conditional',
    redistribution: 'conditional',
    shareAlike: true,
  },
  '2026-12-20',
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
  notes: 'Station codes and platform-line midpoints of the three operators.',
} satisfies SourceRecord;

export function officialLink(
  operator: ShinagawaOperator,
  from: SourceRecord,
  kind: StationExternalLink['kind'],
  label: LocalizedNames,
): StationExternalLink {
  return {
    kind,
    label,
    url: from.url ?? '',
    operatorId: operatorId(operator),
    stationId: stationId(operator),
    sourceId: from.id,
  };
}

export const jrLinks = [
  officialLink(
    'jr-east',
    jrMap,
    'official_floor_map',
    names('JR東日本 品川駅 構内図', 'JR East Shinagawa Station map', 'JR东日本 品川站站内图'),
  ),
  officialLink(
    'jr-central',
    jrCentralMap,
    'official_floor_map',
    names('JR東海 品川駅 構内図', 'JR Central Shinagawa Station map', 'JR东海 品川站站内图'),
  ),
  officialLink(
    'jr-central',
    jrCentralAccess,
    'accessibility_info',
    names(
      'JR東海 品川駅 バリアフリー',
      'JR Central Shinagawa Station accessibility',
      'JR东海 品川站无障碍信息',
    ),
  ),
];

export const jrSources: SourceRecord[] = [
  ksjSource,
  jrMap,
  jrMapEn,
  jrTrack3,
  jrCentralMap,
  jrCentralAccess,
  accessGuide,
  shinkansenDoors,
  wikipedia,
];
