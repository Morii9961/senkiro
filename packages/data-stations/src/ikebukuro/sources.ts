import type {
  FareZone,
  LocalizedNames,
  SkId,
  SourceRecord,
  StationExternalLink,
} from '@senkiro/contracts';
import { createHubBuilder, names } from '../hub-kit/hub-builder.ts';

export const checkedAt = '2026-12-24';
export const complexId = 'sk:complex:kanto:ikebukuro';
export const wardOrCity = '東京都豊島区';

const owners = ['jr-east', 'tokyo-metro', 'tobu', 'seibu'] as const;
export type IkebukuroOperator = (typeof owners)[number];

/** The four stations, their operators and all lines but the Shonan–Shinjuku are in the Kanto registry. */
export const operatorId = (operator: IkebukuroOperator): SkId<'operator'> =>
  `sk:operator:jp:${operator}`;
export const stationId = (operator: IkebukuroOperator): SkId<'station'> =>
  `sk:station:kanto:${operator}-ikebukuro`;
export const lineId = (slug: string): SkId<'line'> => `sk:line:kanto:${slug}`;
/** The last segment of the operator ID; the station legend looks the zone up by it. */
export const paid = (operator: IkebukuroOperator): FareZone => `paid:${operator}`;

/** `MB2F` is the mezzanine below B2F; see `levels.ts`. */
export type Floor = 'B4F' | 'MB2F' | 'B2F' | 'B1F' | '1F' | '2F';

export const { entity, level, sector } = createHubBuilder<Floor>({
  hub: 'ikebukuro',
  complexId,
  checkedAt,
  stationOf: (zone) => {
    const owner = owners.find((o) => paid(o) === zone);
    if (!owner) {
      throw new Error(`No Ikebukuro operator for ${zone}`);
    }
    return stationId(owner);
  },
});

type Terms = Pick<
  SourceRecord,
  'license' | 'licenseUrl' | 'commercialUse' | 'redistribution' | 'shareAlike'
>;
const consulted = (licenseUrl: string | null, remark = ''): Terms => ({
  license: `Publisher rights reserved. Consulted for station facts only.${remark}`,
  licenseUrl,
  commercialUse: licenseUrl ? 'conditional' : 'unknown',
  redistribution: 'no',
  shareAlike: false,
});
const jrTerms = consulted('https://www.jreast.co.jp/site/rules.html');
const tobuTerms = consulted('https://www.tobu.co.jp/sitepolicy/');
const seibuTerms = consulted('https://www.seiburailway.jp/policy/');
const metroTerms = consulted('https://www.tokyometro.jp/terms/index.html');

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
    id: `sk:source:ikebukuro:${slug}`,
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
  '池袋駅 構内図・バリアフリー情報（1F・2F・B1F・立体図）',
  'https://www.jreast.co.jp/estation/stations/108.html',
  'Tracks 1–8 with their directions, every stair, escalator and lift A–D by gate hall, the five gate names, the red step-free line and the public roads of B1F. Floor sheets dated September 2026, the oblique drawing (Kotsu Shimbunsha) February 2026.',
  jrTerms,
  '2026-09',
);
export const jrMapEn = source(
  'jr-east-map-en',
  'JR East',
  'Guide Maps for Major Stations (Ikebukuro Station)',
  'https://www.jreast.co.jp/e/stations/e108.html',
  'English names: South Gate, Central Gate 1 and 2, North Gate, Metropolitan Gate, the Southern, Central and Northern Passages, Orange, Apple, Azeria and Cherry Road, and the East and West Exits.',
  jrTerms,
  '2026-09',
);
export const tobuMap = source(
  'tobu-map',
  '東武鉄道',
  '池袋駅 構内マップ',
  'https://www.tobu.co.jp/railway/guide/station/insidemap/?stationId=7105',
  'Three terminal platforms on 1F with tracks 1–5, the South Gate on 1F, Central 1, the JR transfer gate, Central 2 and the North Gate on B1F, one lift per platform and the wheelchair route. The plan prints no date.',
  tobuTerms,
);
export const tobuStation = source(
  'tobu-station',
  '東武鉄道',
  '池袋駅 駅情報',
  'https://www.tobu.co.jp/railway/guide/station/info/7105.html',
  'Station number TJ01 and the list of station facilities, which names escalators that neither plan draws on the platforms.',
  tobuTerms,
);
export const seibuMap = source(
  'seibu-map',
  '西武鉄道',
  '池袋駅 駅構内図',
  'https://www.seiburailway.jp/railway/station/ikebukuro/',
  'Tracks 1–7 and the limited express platform on 1F, which tracks are arrivals only, the gates on 1F and B1F, the Seibu South Gate with its hours, stairs A–D and H–J, escalators E–G and the single lift with the dotted step-free line. Plan dated 1 August 2026.',
  seibuTerms,
  '2026-08-01',
);
export const metroMap = source(
  'tokyo-metro-map',
  '東京メトロ',
  '池袋駅 構内立体図・出入口情報',
  'https://www.tokyometro.jp/station/ikebukuro/yardmap/index_print.html',
  'Platforms of the three lines, the seven gates, the public passages with every numbered exit, and the red step-free line. Plan as of October 2026, exit list revised March 2026.',
  metroTerms,
  '2026-10',
);
export const metroMapEn = source(
  'tokyo-metro-map-en',
  'Tokyo Metro',
  'Ikebukuro Station Map (English)',
  'https://www.tokyometro.jp/lang_en/station/ikebukuro/index.html',
  'English gate names: Central, South and West Passage gates; station numbers M25, Y09 and F09.',
  metroTerms,
  '2026-10',
);
export const metroMapZh = source(
  'tokyo-metro-map-zh',
  '东京地铁',
  '池袋站 站内立体图（简体中文）',
  'https://www.tokyometro.jp/lang_cn/station/yardmap_img/figure_yardmap_ikebukuro_all.jpg',
  'Simplified Chinese line and gate names, such as 中央通道西检票口. Orange, Azeria and Cherry Road stay in English on this plan.',
  metroTerms,
  '2026-10',
);
export const metroAccess = source(
  'tokyo-metro-access',
  '東京メトロ',
  '池袋駅 バリアフリー設備',
  'https://www.tokyometro.jp/station/ikebukuro/accessibility/index.html',
  'Where each lift and escalator runs, with hours for some of them. Calls the floor between the Fukutoshin Line platform and the transfer passage 中二階, and names the Esola lift by exit 4.',
  metroTerms,
);
export const accessGuide = source(
  'ecomo-ikebukuro',
  '交通エコロジー・モビリティ財団',
  'らくらくおでかけネット 池袋駅',
  'https://www.ecomo-rakuraku.jp/ja/station/池袋',
  'Which tracks of each operator have platform doors, which gates a wheelchair user should take, and the hours of three street lifts. The page prints no date.',
  {
    license: 'No reproduction, no commercial use. Consulted for station facts only.',
    licenseUrl: 'https://www.ecomo-rakuraku.jp/ja/info/rule.html',
    commercialUse: 'no',
    redistribution: 'no',
    shareAlike: false,
  },
);
export const signGuide = source(
  'toshima-signs',
  '豊島区',
  '池袋駅周辺 サインガイドライン・再生委員会資料',
  'https://www.city.toshima.lg.jp/documents/24758/7-saiseiiinkai-shiryou3-3.pdf',
  'English forms of the East and West Exits. That West Exit (South) is exit 4, West Exit (Central) exit 19, West Exit (North) exit 20a, East Exit (North) exit 22, East Exit (Central) exit 37 and East Exit (South) exit 38 was read only as a search extract of the ward’s sign guideline, whose own file is no longer online.',
  consulted(null),
  '2018-05',
);
export const wikipedia = source(
  'wikipedia-ja',
  'ウィキペディア日本語版',
  '池袋駅',
  'https://ja.wikipedia.org/wiki/池袋駅',
  'Platform layouts, tracks shared by two faces, first days of platform doors, the renaming of the west exits in 2019, the limited express platform in line with track 7 and the level way from the Seibu lift to the street. Revision of 16 December 2026.',
  {
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.ja',
    commercialUse: 'conditional',
    redistribution: 'conditional',
    shareAlike: true,
  },
  '2026-12-16',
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
  notes: 'Station codes and platform-line midpoints of the four operators.',
} satisfies SourceRecord;

export const sources: SourceRecord[] = [
  jrMap,
  jrMapEn,
  tobuMap,
  tobuStation,
  seibuMap,
  metroMap,
  metroMapEn,
  metroMapZh,
  metroAccess,
  accessGuide,
  signGuide,
  wikipedia,
  ksjSource,
];

const link = (
  operator: IkebukuroOperator,
  from: SourceRecord,
  kind: StationExternalLink['kind'],
  label: LocalizedNames,
): StationExternalLink => ({
  kind,
  label,
  url: from.url ?? '',
  operatorId: operatorId(operator),
  stationId: stationId(operator),
  sourceId: from.id,
});
export const externalLinks = [
  link(
    'jr-east',
    jrMap,
    'official_floor_map',
    names('JR東日本 池袋駅 構内図', 'JR East station plan', 'JR东日本 池袋站 站内图'),
  ),
  link(
    'tobu',
    tobuMap,
    'official_floor_map',
    names('東武鉄道 池袋駅 構内マップ', 'Tobu station plan', '东武铁道 池袋站 站内图'),
  ),
  link(
    'seibu',
    seibuMap,
    'official_floor_map',
    names('西武鉄道 池袋駅 駅構内図', 'Seibu station plan', '西武铁道 池袋站 站内图'),
  ),
  link(
    'tokyo-metro',
    metroMap,
    'official_floor_map',
    names('東京メトロ 池袋駅 構内立体図', 'Tokyo Metro station plan', '东京地铁 池袋站 站内图'),
  ),
];
