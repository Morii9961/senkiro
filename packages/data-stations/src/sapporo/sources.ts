import type {
  FareZone,
  LocalizedNames,
  SkId,
  SourceRecord,
  StationExternalLink,
} from '@senkiro/contracts';
import { createHubBuilder, names } from '../hub-kit/hub-builder.ts';

export const checkedAt = '2026-12-23';
export const complexId = 'sk:complex:hokkaido:sapporo';

/** Sapporo and Odori are two subway stations of one operator, so stations and operators differ here. */
export type SapporoStation = 'jr' | 'sapporo' | 'odori';

const jrOperator = 'sk:operator:jp:ksj-75fa109132';
const subwayOperator = 'sk:operator:jp:ksj-e2bb98609f';

/** Registry IDs from the national catalogue, so that maps and the route engine resolve to this hub. */
export const stationIds: Record<SapporoStation, SkId<'station'>> = {
  jr: 'sk:station:jp:ksj-000227',
  sapporo: 'sk:station:jp:ksj-000228',
  odori: 'sk:station:jp:ksj-000232',
};
export const operatorIds: Record<'jr' | 'subway', SkId<'operator'>> = {
  jr: jrOperator,
  subway: subwayOperator,
};
/** The last segment of the operator ID; the station legend looks the zone up by it. */
export const jrPaid = 'paid:ksj-75fa109132' satisfies FareZone;
export const subwayPaid = 'paid:ksj-e2bb98609f' satisfies FareZone;

export const lines = {
  hakodate: 'sk:line:jp:ksj-61f6dd00ac',
  chitose: 'sk:line:jp:ksj-c22ed90761',
  sassho: 'sk:line:jp:ksj-85151c7a48',
  namboku: 'sk:line:jp:ksj-d6e25d61c9',
  tozai: 'sk:line:jp:ksj-70e8864c39',
  toho: 'sk:line:jp:ksj-3c598ab421',
} satisfies Record<string, SkId<'line'>>;

export type Floor = 'B4F' | 'B3F' | 'B2F' | 'B1F' | 'M1F' | '1F' | '2F';

const hub = (subwayStation: 'sapporo' | 'odori') =>
  createHubBuilder<Floor>({
    hub: 'sapporo',
    complexId,
    checkedAt,
    stationOf: (zone) => {
      if (zone === jrPaid) {
        return stationIds.jr;
      }
      if (zone === subwayPaid) {
        return stationIds[subwayStation];
      }
      throw new Error(`No Sapporo operator for ${zone}`);
    },
  });

/** Both subway stations share one fare zone; the builder decides which station owns a paid area. */
export const { entity, level, sector } = hub('sapporo');
export const { sector: odoriSector } = hub('odori');

type Terms = Pick<SourceRecord, 'license' | 'licenseUrl' | 'commercialUse' | 'redistribution'>;

const consulted = (licenseUrl: string): Terms => ({
  license: 'Publisher rights reserved. Consulted for station facts only.',
  licenseUrl,
  commercialUse: 'conditional',
  redistribution: 'no',
});
const terms = {
  jrHokkaido: consulted('https://www.jrhokkaido.co.jp/other/goriyou.html'),
  city: consulted('https://www.city.sapporo.jp/s014/4286.html'),
  tourism: consulted('https://www.sapporo.travel/zh/'),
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
    id: `sk:source:sapporo:${slug}`,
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
  'jr-hokkaido-construction-map',
  'JR北海道',
  '札幌駅 新幹線工事に伴う影響について（1階・地下1階 案内図、立体図）',
  'https://www.jrhokkaido.co.jp/construction/',
  'Three plans of the state as of 21 October 2026: the East and West Gates, the stairs, escalator and lift of each platform, the passages narrowed or closed by the Shinkansen works, and every way between 1F and the first basement, with the ones out of use crossed out.',
  terms.jrHokkaido,
  '2026-10-21',
);
export const jrPlatform11 = source(
  'jr-hokkaido-platform-11',
  'JR北海道',
  '札幌駅 11番ホームの使用開始について',
  'https://www.jrhokkaido.co.jp/CM/Info/press/pdf/220817_KO_sapporo_st.pdf',
  'From 16 October 2022 track 1 is out of use and the platforms are 2 to 11; rapid Airport trains use tracks 5 and 6; every Gakuen-toshi Line departure uses track 11, which has two stairways, two escalators and one lift.',
  terms.jrHokkaido,
  '2022-08-17',
);
export const jrTohoWay = source(
  'jr-hokkaido-toho-way',
  'JR北海道・札幌駅総合開発',
  'お客様通路の切替について（地下鉄東豊線さっぽろ駅とJR札幌駅）',
  'https://www.jrhokkaido.co.jp/construction/pdf/information20240118.pdf',
  'From 15 May 2024 the way between the Toho Line concourse (printed B2F) and the JR station runs by new stairs and escalators to the first basement and on to the East Concourse.',
  terms.jrHokkaido,
  '2024-01-18',
);
export const jrNarrowing = source(
  'jr-hokkaido-narrowing',
  'JR北海道',
  '新幹線工事に伴う札幌駅東西コンコースへの影響について（通路幅員縮小等）',
  'https://www.jrhokkaido.co.jp/CM/Info/press/pdf/20240118_KO_turohukuinsyukusyou.pdf',
  'Names the East and West connecting passages on 1F and in the basement, which stay open but narrower while the work lasts, planned until about 2027.',
  terms.jrHokkaido,
  '2024-01-18',
);
export const sapporoMap = source(
  'subway-map-sapporo',
  '札幌市交通局',
  'さっぽろ駅 構内図（南北線 N06・東豊線 H07）',
  'https://www.city.sapporo.jp/documents/23641/sapporo.pdf',
  'North and South Gates of both lines, exits 2–24, the corridor between the lines, lifts and the barrier-free route. Exits 4 and 5 closed since 3 August 2024. Prints no floor labels. Index page updated 30 November 2026.',
  terms.city,
  '2026-11-30',
);
export const odoriMap = source(
  'subway-map-odori',
  '札幌市交通局',
  '大通駅 構内図（南北線 N07・東西線 T09・東豊線 H08）',
  'https://www.city.sapporo.jp/documents/23641/oodooriekikounaizu355.pdf',
  'Drawn in depth with printed floors B1–B4: paid areas in the line colours, every gate, stairway, escalator and lift, the stops of each lift and the barrier-free route. Exits 4 and 9 closed from 8 May and exit 3 from 9 July; no year is printed. Index page updated 30 November 2026.',
  terms.city,
  '2026-11-30',
);
export const transferGuide = source(
  'subway-transfer-guide',
  '札幌市交通局',
  'さっぽろ駅での乗り換え方法',
  'https://www.city.sapporo.jp/st/s110/127449.html',
  'Changing between the Namboku and Toho Lines at Sapporo means leaving the gates and entering again within 30 minutes; paper tickets must leave by the yellow machines of the South Gates.',
  terms.city,
  '2026-07-24',
);
export const accessGuide = source(
  'ecomo-odori',
  '交通エコロジー・モビリティ財団',
  'らくらくおでかけネット 大通駅・札幌駅',
  'https://www.ecomo-rakuraku.jp/ja/station/odori',
  'Odori: an island platform for the Tozai Line and side platforms for the other two lines, all with platform doors; step-free ways between street, gates and platforms; exits 3, 4 and 9 closed. JR Sapporo: step-free ways between street, gates and platforms, with no word on platform doors.',
  terms.ecomo,
);
export const wikipedia = source(
  'wikipedia',
  'ウィキペディア日本語版',
  '札幌駅・さっぽろ駅・大通駅',
  'https://ja.wikipedia.org/wiki/さっぽろ駅',
  'Used for what the operators’ plans do not print: subway track numbers and directions, the lines of each JR track, floor depths, the first day of platform-door operation, and which exits have a lift to the street. The three articles were read.',
  terms.wikipedia,
);
export const tourismZh = source(
  'tourism-zh',
  '札幌观光协会',
  '札幌的交通（简体中文）',
  'https://www.sapporo.travel/zh/info/about/transportation-sapporo/',
  'Simplified Chinese wording printed by the city’s visitor site: 札幌站, 大通站, 南北线, 东西线, 东丰线, 函馆本线, 千岁线, 学园都市线. Its sister page on reaching the city prints 新千岁机场.',
  terms.tourism,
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

export const stationMaps: Record<SapporoStation, SourceRecord> = {
  jr: jrMap,
  sapporo: sapporoMap,
  odori: odoriMap,
};

function officialLink(
  station: SapporoStation,
  kind: StationExternalLink['kind'],
  label: LocalizedNames,
  url: string,
): StationExternalLink {
  return {
    kind,
    label,
    url,
    operatorId: station === 'jr' ? jrOperator : subwayOperator,
    stationId: stationIds[station],
    sourceId: stationMaps[station].id,
  };
}

/** The city asks for links to its home page, so the station plans are not linked directly. */
export const externalLinks = [
  officialLink(
    'jr',
    'operator_info',
    names('JR北海道 公式サイト', 'JR Hokkaido official site', 'JR北海道官方网站'),
    'https://www.jrhokkaido.co.jp/',
  ),
  officialLink(
    'sapporo',
    'operator_info',
    names('札幌市 公式サイト', 'City of Sapporo official site', '札幌市官方网站'),
    'https://www.city.sapporo.jp/',
  ),
];

export const sources: SourceRecord[] = [
  ksjSource,
  jrMap,
  jrPlatform11,
  jrTohoWay,
  jrNarrowing,
  sapporoMap,
  odoriMap,
  transferGuide,
  accessGuide,
  wikipedia,
  tourismZh,
];
