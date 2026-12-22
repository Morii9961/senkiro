import type { SourceRecord } from '@senkiro/contracts';
import type { PassClause } from './terms.ts';

function source(slug: string, publisher: string, title: string, url: string, read = '2026-12-22') {
  return {
    id: `sk:source:jp:${slug}`,
    title,
    publisher,
    url,
    retrievedAt: read,
    sourceDate: null,
    license: 'Official publication. Factual terms and prices only.',
    licenseUrl: null,
    commercialUse: 'unknown',
    redistribution: 'no',
    shareAlike: false,
    attributionText: `${publisher} ${title}`,
    notes: 'Read against the operator publication.',
  } satisfies SourceRecord;
}

const JRP = 'https://japanrailpass.net/en';
const WEST = 'https://www.westjr.co.jp/travel-information/en';
const MAPS = `${WEST}/assets/img/tickets-passes`;
const ODEKAKE = 'https://tickets.jr-odekake.net/shohindb/view/consumer/tokutoku/detail.html?shnId=';
const today = '2026-12-23';

export const PASS_SOURCES = {
  jrpPrices: source('jrp-prices', 'JR Group', 'Types and prices', `${JRP}/purchase/price/`),
  jrpPriceRevision: source(
    'jrp-price-revision-2026',
    'JRグループ',
    'ジャパン・レール・パスの価格改定（2026年4月9日）',
    'https://jr-central.co.jp/news/release/_pdf/000045499.pdf',
  ),
  jrpEligibility: source(
    'jrp-eligibility',
    'JR Group',
    'Eligibility for use',
    `${JRP}/about_jrp/riyou/`,
    today,
  ),
  jrpRoutes: source('jrp-scope', 'JR Group', 'Scope of validity', `${JRP}/about_jrp/route/`, today),
  jrpConditions: source(
    'jrp-conditions',
    'JR Group',
    'Conditions for use',
    `${JRP}/use/conditions-for-use/`,
    today,
  ),
  jrpNozomi: source(
    'jrp-nozomi-mizuho',
    'JR Group',
    'Use of NOZOMI/MIZUHO trains',
    `${JRP}/use/special-ticket/`,
    today,
  ),
  jrpNozomiPrices: source(
    'jrp-nozomi-mizuho-prices',
    'JR Group',
    'NOZOMI MIZUHO Ticket: prices for all sections',
    'https://japanrailpass.net/assets/pdf/special-ticket/en/price_for_all_sections_new.pdf',
    today,
  ),
  jrpOverseas: source(
    'jrp-purchase-overseas',
    'JR Group',
    'Purchase at a travel agency overseas',
    `${JRP}/purchase/overseas/`,
    today,
  ),
  kansaiWide: source(
    'jr-west-kansai-wide',
    'JR西日本',
    '関西ワイドエリアパス',
    `${ODEKAKE}125000343`,
  ),
  kansaiWideEn: source(
    'jr-west-kansai-wide-en',
    'JR-West',
    'Kansai WIDE Area Pass',
    `${WEST}/tickets-passes/jrwest-rail-pass/kansai_wide/`,
  ),
  kansaiWideMap: source(
    'jr-west-kansai-wide-map',
    'JR-West',
    'Kansai WIDE Area Pass: available area',
    `${MAPS}/jrwest-rail-pass/kansai_wide_map.jpg`,
  ),
  sanyoSanin: source(
    'jr-west-sanyo-sanin',
    'JR西日本',
    '山陽・山陰エリアパス',
    `${ODEKAKE}123000474`,
  ),
  sanyoSaninEn: source(
    'jr-west-sanyo-sanin-en',
    'JR-West',
    "Sanyo-San'in Area Pass",
    `${WEST}/tickets-passes/jrwest-rail-pass/sanyo_sanin/`,
  ),
  sanyoSaninMap: source(
    'jr-west-sanyo-sanin-map',
    'JR-West',
    "Sanyo-San'in Area Pass: available area",
    `${MAPS}/jrwest-rail-pass/sanyo_sanin_map.jpg`,
  ),
  arch: source(
    'jr-west-hokuriku-arch',
    'JR-West',
    'Hokuriku Arch Pass',
    `${WEST}/tickets-passes/other/hokuriku-arch-pass/`,
  ),
  archMap: source(
    'jr-west-hokuriku-arch-map',
    'JR-West',
    'Hokuriku Arch Pass: available area',
    `${MAPS}/other/hokuriku_arch_map_02.jpg`,
    today,
  ),
  archRevision: source(
    'jr-west-visitor-passes-2026',
    'JR西日本',
    '訪日旅行商品の拡充（2026年1月28日）',
    'https://www.westjr.co.jp/press/article/items/260128_00_press_Hounitiryoko_kakujyu_2.pdf',
  ),
  lite: source(
    'surutto-krp-lite',
    'スルッとKANSAI',
    'About KANSAI RAILWAY PASS LITE',
    'https://www.surutto.com/kansai_rwpl/en/krp.html',
  ),
  liteMap: source(
    'surutto-krp-lite-map',
    'スルッとKANSAI',
    'KANSAI RAILWAY PASS LITE: available area map 2026',
    'https://www.surutto.com/kansai_rwpl/assets/pdf/areamap2026_en.pdf',
  ),
  subway: source(
    'tokyo-subway-ticket-2026',
    '東京都・東京メトロ',
    '企画乗車券の価格改定とQR乗車券（2026年1月30日）',
    'https://www.metro.tokyo.lg.jp/information/press/2026/01/2026013016',
  ),
  subwayQr: source(
    'tokyo-subway-ticket-qr',
    '東京都・東京メトロ',
    'QR乗車券の発売概要',
    'https://www.metro.tokyo.lg.jp/documents/d/tosei/20260130_13_01',
  ),
  subwayBuyers: source(
    'tokyo-subway-ticket-buyers',
    '東京メトロ',
    'Tokyo Subway Ticket',
    'https://www.tokyometro.jp/en/ticket/travel/index.html',
    today,
  ),
  enjoyEco: source(
    'osaka-metro-enjoy-eco',
    'Osaka Metro',
    '1日乗車券「エンジョイエコカード」',
    'https://subway.osakametro.co.jp/guide/page/enjoy-eco.php',
    today,
  ),
  seishun: source('jr-seishun-18', 'JRグループ', '青春18きっぷ', `${ODEKAKE}126000037`, today),
  seishunOption: source(
    'jr-hokkaido-seishun-18-option',
    'JR北海道',
    '青春18きっぷ北海道新幹線オプション券',
    'https://www.jrhokkaido.co.jp/CM/Otoku/007208/',
    today,
  ),
} as const satisfies Record<string, SourceRecord>;

export type PassSource = keyof typeof PASS_SOURCES;

/** A clause of the terms; the article reference defaults to the title of the page. */
export function clause(
  ruleId: string,
  source: PassSource,
  summary: string,
  articleRef: string = PASS_SOURCES[source].title,
): PassClause {
  return { ruleId: `pass.${ruleId}`, articleRef, officialUrl: PASS_SOURCES[source].url, summary };
}

const idsByUrl: ReadonlyMap<string, string> = new Map(
  Object.values(PASS_SOURCES).map(({ id, url }) => [url, id]),
);

/** The source records behind some citations, without repeats. */
export function sourceIdsOf(citations: Iterable<{ officialUrl: string }>): string[] {
  return [
    ...new Set(
      [...citations].flatMap(({ officialUrl }) => {
        const id = idsByUrl.get(officialUrl);
        return id === undefined ? [] : [id];
      }),
    ),
  ];
}
