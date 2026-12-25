import type {
  FareZone,
  LocalizedNames,
  PlatformTrack,
  SkId,
  SourceRecord,
  StationExternalLink,
} from '@senkiro/contracts';
import { createHubBuilder, names } from '../hub-kit/hub-builder.ts';

export const checkedAt = '2026-12-24';
export const complexId = 'sk:complex:kanto:shibuya';
export const wardOrCity = '東京都渋谷区';

export type ShibuyaOperator = 'jr-east' | 'tokyo-metro' | 'tokyu' | 'keio';

export const operatorId = (operator: ShibuyaOperator): SkId<'operator'> =>
  `sk:operator:jp:${operator}`;
export const stationId = (operator: ShibuyaOperator): SkId<'station'> =>
  `sk:station:kanto:${operator}-shibuya`;
export const lineId = (slug: string): SkId<'line'> => `sk:line:kanto:${slug}`;

/**
 * One fare area per gate owner, not per line. Tokyu runs the whole underground station, so the Hanzomon
 * and Fukutoshin Lines share `paid:tokyu` with the Den-en-toshi and Toyoko Lines and trains change
 * between them without a gate. `paid:tokyo-metro` is the Ginza Line alone.
 */
export const paid = (operator: ShibuyaOperator): FareZone => `paid:${operator}`;

export type Floor = 'B5F' | 'B4F' | 'B3F' | 'B2F' | 'B1F' | '1F' | '2F' | '3F' | '4F';

export const { entity, level, sector } = createHubBuilder<Floor>({
  hub: 'shibuya',
  complexId,
  checkedAt,
  stationOf: (zone) => stationId(zone.slice('paid:'.length) as ShibuyaOperator),
});

/** One direction printed for a track. */
export const service = (slug: string, towards: LocalizedNames) => ({
  railLineId: lineId(slug),
  towards,
});

export const doors = (
  status: 'installed' | 'planned',
  since: string | null,
  sourceIds: string[],
  note = 'Door positions are schematic.',
): NonNullable<PlatformTrack['platformDoors']> => ({ status, since, sourceIds, note });

type Terms = Pick<SourceRecord, 'license' | 'licenseUrl' | 'commercialUse' | 'redistribution'>;

const consulted = (licenseUrl: string | null): Terms => ({
  license: licenseUrl
    ? 'Publisher rights reserved. Consulted for station facts only.'
    : 'Unknown: no site-wide terms page was found. Consulted for station facts only.',
  licenseUrl,
  commercialUse: 'conditional',
  redistribution: 'no',
});
const terms = {
  jr: consulted('https://www.jreast.co.jp/site/rules.html'),
  metro: consulted('https://www.tokyometro.jp/terms/index.html'),
  tokyu: consulted('https://www.tokyu.co.jp/use/'),
  keio: consulted('https://www.keio.co.jp/contact/site/'),
  unknown: consulted(null),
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
    id: `sk:source:shibuya:${slug}`,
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
  'jr-east-map',
  'JR東日本',
  '渋谷駅 構内図',
  'https://www.jreast.co.jp/estation/stations/808.html',
  'Floor plan 1F to 3F: both platforms, the four gates and the exit-only gate, every stair, escalator and lift A–F, and the sections closed for works. Plan as of November 2026, with a note that the works may change parts of it. Says that every gate has a step-free way to every platform.',
  terms.jr,
  '2026-11-01',
);
export const jrNotice = source(
  'jr-east-notice-2025-02',
  'JR東日本',
  '渋谷駅からのお願い',
  'https://www.jreast.co.jp/estation/stations/pdf/202502_808_notice.pdf',
  'The street way from the South Gate through the West Exit and round the works to Hachiko Square, about 250 m. Dated by its file name, February 2025.',
  terms.jr,
  '2025-02-01',
);
export const tokyuMap = source(
  'tokyu-map',
  '東急電鉄',
  '渋谷駅 駅構内図・階層別の地図',
  'https://www.tokyu.co.jp/area/shibuya/station/',
  'An overview and one plan each for B1F/B2F, B2F/B3F, the B3F platform and B4F/B5F: all six gates, every exit A0–C3, lifts 1, 20a, 20b, 21, 22, 23, 31, 32 and A–F, moving direction of the escalators, and the step-free line. Plans as of 21 August 2026.',
  terms.tokyu,
  '2026-08-21',
);
export const metroMap = source(
  'tokyo-metro-map',
  '東京メトロ',
  '渋谷駅 構内立体図',
  'https://www.tokyometro.jp/station/shibuya/yardmap/index_print.html',
  'Pictorial view of the whole complex: the Ginza Line platform, its three gates, the public lift and escalators at Shibuya Scramble Square, and the ways to the other companies. View as of August 2025, the oldest of the four plans.',
  terms.metro,
  '2025-08-01',
);
export const metroAccess = source(
  'tokyo-metro-access',
  '東京メトロ',
  '渋谷駅 バリアフリー設備',
  'https://www.tokyometro.jp/station/shibuya/accessibility/index.html',
  'Ginza Line lift from the platform to the Meiji-dori Gate, the escalators beside it, and the public lift from the Scramble Square Gate to the street. Revised 6 June 2020; it still uses exit numbers that were changed later, so none is taken from it.',
  terms.metro,
  '2020-06-06',
);
export const keioMap = source(
  'keio-map',
  '京王電鉄',
  '渋谷駅 駅構内図・階層図',
  'https://www.keio.co.jp/train/station/in01_shibuya/',
  'Plan and level diagram: the departure island, the arrivals platform, the Central, West and Avenue Gates, the lift inside the West Gate and the public lift at Shibuya Mark City. As of the end of September 2026.',
  terms.keio,
  '2026-09-30',
);
export const markCity = source(
  'mark-city-access',
  '渋谷マークシティ',
  'アクセス紹介',
  'https://www.s-markcity.co.jp/access/',
  'The building’s own floor for each Inokashira Line gate: Central Gate to East Mall 2F, Avenue Gate to Restaurants Avenue 4F, West Gate to West Mall 1F.',
  terms.unknown,
);
export const accessGuide = source(
  'ecomo-station',
  '交通エコロジー・モビリティ財団',
  'らくらくおでかけネット 渋谷駅',
  'https://www.ecomo-rakuraku.jp/ja/station/Shibuya/',
  'Platform doors on every platform except JR’s, and the note that Tokyu manages the Hanzomon Line station.',
  terms.ecomo,
);
export const wikipedia = source(
  'wikipedia',
  'ウィキペディア日本語版',
  '渋谷駅',
  'https://ja.wikipedia.org/wiki/渋谷駅',
  'Used for what the plans do not print: which company runs which part, first days of the platform doors, directions beyond the ones on the plans, and the change between Tokyo Metro lines outside the gates.',
  terms.wikipedia,
);
export const doorPlan = source(
  'shibuya-keizai-2025-03',
  'シブヤ経済新聞',
  'JR東日本、山手線・渋谷駅にホームドア設置へ　2028年度までに',
  'https://www.shibukei.com/headline/19004/',
  'The Yamanote Line platform at Shibuya has no platform doors yet; JR East plans them by fiscal 2028.',
  terms.unknown,
  '2025-03-04',
);
export const newSouthGate = source(
  'impress-watch-2024-04',
  'Impress Watch',
  'JR渋谷駅に新駅舎・新南改札　7月21日使用開始',
  'https://www.watch.impress.co.jp/docs/news/1586628.html',
  'Reproduces JR East’s plan of the 3F New South Gate: the gate opens onto an east–west passage, Shibuya Sakura Stage to the west and Shibuya Stream to the east.',
  terms.unknown,
  '2024-04-23',
);
export const matcha = source(
  'matcha-jr-gates',
  'MATCHA',
  'JR渋谷駅・ホームから改札(ハチ公・中央・南・新南)へはどう行く？',
  'https://matcha-jp.com/jp/1166',
  'Photo guide on foot: left from the Hachiko Exit to the stairs of exit A8, left from the East Exit to the Miyamasuzaka Exit, and the ways from the 3F gates.',
  terms.unknown,
  '2025-07-25',
);
/** Unofficial, undated and partly older than the plans. Only used for ways that no operator draws. */
export const walkingGuide = source(
  'eki-kara-access',
  '駅からアクセス',
  '【渋谷駅乗り換え】JR線→京王井の頭線への全パターン経路',
  'https://eki-kara-access.tokyo/shibuyaeki-norikae-jr-keioinogashirasen/',
  'Unofficial photo guide on foot, with its sister pages on the West Exit and on the lifts: West Exit, Moyai statue, under the viaduct and across the road to Shibuya Mark City; exit A5 opposite Mark City; lift 23 from 3F to the street. It is older than the plans in places (it knows no lift inside the Keio gates), and the plans win wherever both speak.',
  terms.unknown,
);
export const liftGuide = source(
  'shibutama-lift-route',
  'しぶたま',
  '渋谷駅の井の頭線から湘南新宿ラインの乗り換え！何号車か＆エレベーターでの行き方',
  'https://shibuyascrambledeggs.com/2025/03/10/渋谷駅の井の頭線から湘南新宿ラインの乗り換え/',
  'Unofficial description of the change with lifts only: Mark City lift, the street crossing, Hachiko Square, the Hachiko and Miyamasuzaka Exits, and the lift behind the Hachiko Gate. Written after the gate moved in January 2025.',
  terms.unknown,
  '2025-03-10',
);

export const streamAccess = source(
  'stream-access',
  '渋谷ストリーム',
  'ACCESS',
  'https://shibuyastream.jp/access/',
  'The building’s own statement that it joins exit C2 of the underground station and the JR New South Exit directly.',
  terms.unknown,
);
export const streamGuide = source(
  'ceres-sakura-stage-route',
  '株式会社セレス',
  '【ご案内｜地下鉄編】セレス新オフィス（渋谷サクラステージ SHIBUYAタワー21階）へのアクセスと入館方法',
  'https://note.com/ceres_inc/n/n57b4133a9817',
  'Floor by floor: exit C2 to the plaza of Shibuya Stream, stairs from 1F to 2F, escalator from 2F to 3F, and the bridge past the JR New South Gate to Shibuya Sakura Stage. A company’s guide for visitors, updated 24 July 2024 after the gate opened there.',
  terms.unknown,
  '2024-07-24',
);

export const goodStream = source(
  'good-stream-step-free',
  'shibuya good stream（渋谷ストリーム）',
  '階段を使わない会場へのアクセス方法',
  'https://good-stream.com/articles/welcome/',
  'Routes without stairs, published by the venue in Shibuya Stream: from the JR New South Gate by the building’s own lift to the street, and from the underground station toward exit C2 and by lift 32 to the street. It also calls the Shibuya Mark City lift number 5.',
  terms.unknown,
  '2026-04-15',
);
/** Unofficial, but written from a wheelchair and with a photo of every lift stop that it names. */
export const wheelchairGuide = source(
  'rakuyuku-shibuya',
  'らくゆく',
  '車いすで行く 山手線バリアフリー情報 渋谷駅編（2025改訂版）',
  'https://rakuyuku.com/?actmode=BlogPageDetail&pageid=735',
  'A wheelchair user’s guide of November 2025, based on the JR plan of that time: lift 23 with its stops at 1F, 2F, 3F and below ground, the ways between the exits along the street, the wide gate at the Hachiko Gate, and the way over the 2F deck to Shibuya Stream. JR has added a lift since then.',
  terms.unknown,
  '2025-11-21',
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

export const operatorMaps: Record<ShibuyaOperator, SourceRecord> = {
  'jr-east': jrMap,
  'tokyo-metro': metroMap,
  tokyu: tokyuMap,
  keio: keioMap,
};

function officialLink(
  operator: ShibuyaOperator,
  label: LocalizedNames,
  url: string,
): StationExternalLink {
  return {
    kind: 'official_floor_map',
    label,
    url,
    operatorId: operatorId(operator),
    stationId: stationId(operator),
    sourceId: operatorMaps[operator].id,
  };
}

export const externalLinks = [
  officialLink(
    'jr-east',
    names('JR東日本 渋谷駅 構内図', 'JR East: Shibuya Station plan', 'JR东日本 涩谷站站内图'),
    jrMap.url,
  ),
  officialLink(
    'tokyo-metro',
    names(
      '東京メトロ 渋谷駅 構内立体図',
      'Tokyo Metro: Shibuya Station view',
      '东京地铁 涩谷站立体图',
    ),
    metroMap.url,
  ),
  officialLink(
    'tokyu',
    names(
      '東急電鉄 渋谷駅 構内図',
      'Tokyu Railways: Shibuya Station plan',
      '东急电铁 涩谷站站内图',
    ),
    tokyuMap.url,
  ),
  officialLink(
    'keio',
    names('京王電鉄 渋谷駅 構内図', 'Keio: Shibuya Station plan', '京王电铁 涩谷站站内图'),
    keioMap.url,
  ),
];

export const sources: SourceRecord[] = [
  ksjSource,
  jrMap,
  jrNotice,
  tokyuMap,
  metroMap,
  metroAccess,
  keioMap,
  markCity,
  accessGuide,
  wikipedia,
  doorPlan,
  newSouthGate,
  matcha,
  walkingGuide,
  liftGuide,
  streamAccess,
  streamGuide,
  goodStream,
  wheelchairGuide,
];
