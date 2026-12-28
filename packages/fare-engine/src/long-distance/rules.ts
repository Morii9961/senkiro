import type { FareExplanationStep, SourceRecord } from '@senkiro/contracts';

/** The rule texts read for this module. JR companies publish the same 旅客営業規則. */
const RETRIEVED_AT = '2026-12-22';

function source(
  slug: string,
  publisher: string,
  title: string,
  url: string,
  date: string | null,
  retrievedAt: string = RETRIEVED_AT,
) {
  return {
    id: `sk:source:jp:${slug}`,
    title,
    publisher,
    url,
    retrievedAt,
    sourceDate: date,
    license: 'Official publication. Factual rates and rule references only.',
    licenseUrl: null,
    commercialUse: 'unknown',
    redistribution: 'no',
    shareAlike: false,
    attributionText: `${publisher} ${title}`,
    notes: 'Read against the operator publication.',
  } satisfies SourceRecord;
}

const JR_WEST_RULES = 'https://www.jr-odekake.net/ticket/guide/assets/pdf/stipulation';

export const LONG_DISTANCE_SOURCES = {
  passengerRules: source(
    'jr-central-passenger-rules-2-1',
    'JR東海',
    '旅客営業規則 第1編・第2編第1章（第12条–第17条）',
    'https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000044970.pdf',
    null,
  ),
  fares: source(
    'jr-west-passenger-rules-2-3',
    'JR西日本',
    '旅客営業規則 第2編第3章 旅客運賃・料金',
    `${JR_WEST_RULES}/2026/covenant2-03.pdf`,
    '2026-10-01',
  ),
  sales: source(
    'jr-west-passenger-rules-2-2',
    'JR西日本',
    '旅客営業規則 第2編第2章 乗車券類の発売',
    `${JR_WEST_RULES}/2026/covenant2-02.pdf`,
    '2026-10-01',
    '2026-12-28',
  ),
  validity: source(
    'jr-west-passenger-rules-2-4',
    'JR西日本',
    '旅客営業規則 第2編第4章 乗車券類の効力',
    `${JR_WEST_RULES}/2024/covenant2-04.pdf`,
    '2026-10-01',
  ),
  amountTables: source(
    'jr-west-passenger-rules-tables',
    'JR西日本',
    '旅客営業規則 別表',
    `${JR_WEST_RULES}/2026/covenant_other.pdf`,
    '2026-10-01',
    '2026-12-28',
  ),
  ticketGuide: source(
    'jr-west-ticket-rules-ebook',
    'JR西日本',
    'きっぷのルール 2026年12月号',
    'https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index47.html',
    '2026-12-01',
  ),
  fareRevision2026: source(
    'jr-east-fare-revision-2026',
    'JR東日本',
    '2026年3月14日 運賃改定・運賃制度の見直し',
    'https://prtimes.com/main/html/rd/p/000001264.000017557.html',
    '2025-10-08',
  ),
  chargeRevision2027: source(
    'jr-central-charge-revision-2027',
    'JR東海・JR西日本',
    '東海道・山陽新幹線 特急料金・グリーン料金の改定',
    'https://jr-central.co.jp/news/release/_pdf/000046069.pdf',
    '2026-10-16',
  ),
  chargeTables: source(
    'jr-central-passenger-rules-table-2',
    'JR東海',
    '旅客営業規則 別表第2号（新幹線特急料金）',
    'https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000045002.pdf',
    null,
    '2026-12-28',
  ),
  seasonCalendar: source(
    'jr-west-passenger-rules-tables',
    'JR西日本',
    '旅客営業規則 別表（別表第1号の3–第1号の5）',
    `${JR_WEST_RULES}/2026/covenant_other.pdf`,
    '2026-10-01',
  ),
  connectionRules: source(
    'jr-central-connection-rules',
    'JR東海',
    '旅客連絡運輸規則',
    'https://railway.jr-central.co.jp/ticket-rule/carriage/_pdf/07.pdf',
    null,
  ),
  connections: source(
    'jr-central-connection-tables',
    'JR東海',
    '旅客連絡運輸規則別表・旅客連絡運輸取扱細則別表',
    'https://railway.jr-central.co.jp/ticket-rule/carriage/_pdf/07-02.pdf',
    null,
  ),
} as const;

export type LongDistanceSource = keyof typeof LONG_DISTANCE_SOURCES;

interface RuleText {
  source: LongDistanceSource;
  articleRef: string;
  summary: string;
}

/** Every provision the module applies. `summary` is our own wording. */
export const LONG_DISTANCE_RULES = {
  sameLine: {
    source: 'passengerRules',
    articleRef: '旅客営業規則 第16条の2',
    summary:
      'The listed Shinkansen and parallel conventional lines count as one line, unless the ticket starts, ends or connects at a station inside a listed section.',
  },
  separateLine: {
    source: 'passengerRules',
    articleRef: '旅客営業規則 第16条の3・第16条の4',
    summary:
      'Shin-Shimonoseki–Hakata is priced separately on the Shinkansen and on the conventional line; the Hokuriku, Hokkaido and Nishi-Kyushu Shinkansen are lines of their own.',
  },
  ticketPerRoute: {
    source: 'fares',
    articleRef: '旅客営業規則 第26条・第68条第4項',
    summary:
      'Where the calculation route closes a loop or turns back, it is cut at that station and a ticket is issued for each part.',
  },
  throughKm: {
    source: 'fares',
    articleRef: '旅客営業規則 第68条第1項',
    summary:
      'Operating km in one direction are added up, also across another railway that takes part in through connection.',
  },
  branchTurnback: {
    source: 'validity',
    articleRef: '旅客営業規則 第160条の4',
    summary:
      'Trains pass the branch station, so the way to the next stop and back is not counted. Leaving at that stop costs the fare for this way.',
  },
  designatedSection: {
    source: 'fares',
    articleRef: '旅客営業規則 第69条',
    summary:
      'Between the listed stations the distance is counted over one prescribed line, whichever of the two is used.',
  },
  thickLine: {
    source: 'fares',
    articleRef: '旅客営業規則 第70条',
    summary:
      'Passing through the central Tokyo network, the shortest distance inside it is counted.',
  },
  trunkFare: {
    source: 'fares',
    articleRef: '旅客営業規則 第77条',
    summary: 'Honshu trunk fare: graduated rates, rounded, plus 10% tax rounded half up to 10 yen.',
  },
  hokkaidoFare: {
    source: 'fares',
    articleRef: '旅客営業規則 第77条の2・第77条の7・第81条の2',
    summary: 'Fare inside JR Hokkaido.',
  },
  eastFare: {
    source: 'fares',
    articleRef: '旅客営業規則 第77条の3・第77条の8・第81条の3',
    summary:
      'Fare inside JR East: its own rates, tax rounded up to 10 yen, and fixed amounts for listed distances.',
  },
  shikokuFare: {
    source: 'fares',
    articleRef: '旅客営業規則 第77条の4・第77条の9・第81条の4',
    summary: 'Fare inside JR Shikoku.',
  },
  kyushuFare: {
    source: 'fares',
    articleRef: '旅客営業規則 第77条の5・第77条の10・第81条の5',
    summary: 'Fare inside JR Kyushu.',
  },
  localFare: {
    source: 'fares',
    articleRef: '旅客営業規則 第77条の6',
    summary: 'Fare on local lines (chiho kotsusen) in Honshu.',
  },
  osakaUrbanFare: {
    source: 'fares',
    articleRef: '旅客営業規則 第78条・第80条',
    summary: 'Fare inside the urban section around Osaka.',
  },
  fixedPairFare: {
    source: 'amountTables',
    articleRef: '旅客営業規則 第79条・別表第2号イの7',
    summary: 'A fixed amount applies between the two listed stations.',
  },
  tokyoShinagawaShinkansen: {
    source: 'fares',
    articleRef: '旅客営業規則 第79条の2',
    summary: 'Tokyo–Shinagawa on the Tokaido Shinkansen has a fixed fare of 170 yen.',
  },
  mixedFare: {
    source: 'fares',
    articleRef: '旅客営業規則 第81条',
    summary:
      'A journey over trunk and local lines uses the trunk table with the fare-calculation km.',
  },
  shortFare: {
    source: 'fares',
    articleRef: '旅客営業規則 第84条–第84条の5',
    summary: 'Up to 10 km a fixed table applies.',
  },
  companySurcharge: {
    source: 'fares',
    articleRef: '旅客営業規則 第85条',
    summary:
      'Across JR companies the whole distance is priced at the Honshu rate, and the additions of JR Hokkaido, East, Shikoku and Kyushu are added for their own distance.',
  },
  studentDiscount: {
    source: 'fares',
    articleRef: '旅客営業規則 第28条・第74条の2・第92条',
    summary:
      'With a student certificate a ticket over more than 100 operating km costs 20% less; less than 10 yen is dropped. JR companies count as one, each ticket on its own.',
  },
  noDoubleDiscount: {
    source: 'fares',
    articleRef: '旅客営業規則 第76条',
    summary: 'Only one discount can be claimed for one ticket.',
  },
  sectionSurcharge: {
    source: 'fares',
    articleRef: '旅客営業規則 第85条の2・第85条の3',
    summary: 'Airport lines and the Seto Ohashi section carry an additional fare.',
  },
  cityZone: {
    source: 'fares',
    articleRef: '旅客営業規則 第86条',
    summary:
      'Between a station in a designated city zone and one more than 200 km from its central station, the fare is counted from the central station.',
  },
  yamanoteZone: {
    source: 'fares',
    articleRef: '旅客営業規則 第87条',
    summary:
      'Between a station in the Yamanote zone and one more than 100 and up to 200 km from Tokyo, the fare is counted from Tokyo.',
  },
  osakaViaHimeji: {
    source: 'fares',
    articleRef: '旅客営業規則 第88条',
    summary: 'Between Shin-Osaka and Himeji or beyond, via Himeji, the fare is counted from Osaka.',
  },
  kitashinchi: {
    source: 'fares',
    articleRef: '旅客営業規則 第89条',
    summary:
      'Between Kitashinchi and stations beyond Amagasaki, via Kashima, the fare is counted from Osaka via Tsukamoto.',
  },
  accessibilityCharge: {
    source: 'fares',
    articleRef: '旅客営業規則 第140条・第79条第2項',
    summary:
      'Inside the listed sections a 10 yen accessibility charge is added, but the total may not exceed the fare to a station outside in the same direction.',
  },
  validity: {
    source: 'validity',
    articleRef: '旅客営業規則 第154条',
    summary:
      'One day up to 100 km, two up to 200 km, one more for every further 200 km; always one day inside a suburban area.',
  },
  stopover: {
    source: 'validity',
    articleRef: '旅客営業規則 第156条',
    summary:
      'A stopover is allowed within the ticket, except up to 100 km, inside a suburban area, and in the city zone printed on the ticket.',
  },
  alternativeRoute: {
    source: 'validity',
    articleRef: '旅客営業規則 第157条・第158条',
    summary:
      'Two or more tickets used together may take the listed alternative route, but without a stopover on it.',
  },
  thickLineDetour: {
    source: 'validity',
    articleRef: '旅客営業規則 第159条・第160条',
    summary:
      'Inside central Tokyo the ticket may take another route without extra fare. With an end inside, leaving a station on such a detour counts as a change of the ticket.',
  },
  zoneTicketUse: {
    source: 'validity',
    articleRef: '旅客営業規則 第165条・第166条',
    summary:
      'Leaving at a station without stopover ends the ticket; it counts as unused when the actual fare is paid instead.',
  },
  revision2026: {
    source: 'fareRevision2026',
    articleRef: '2026年3月14日 運賃改定',
    summary:
      'Applies to purchases from 2026-03-14. Return and circular tickets are no longer sold from that day.',
  },
  nozomiRevision: {
    source: 'chargeRevision2027',
    articleRef: 'のぞみ・みずほ 指定席特急料金の改定',
    summary: 'Applies to purchases from 2027-07-01.',
  },
  greenRevision: {
    source: 'chargeRevision2027',
    articleRef: 'グリーン料金の改定',
    summary: 'Applies to travel from 2027-12-15.',
  },
  shinkansenExpress: {
    source: 'chargeTables',
    articleRef: '旅客営業規則 第125条第1項第1号イ・別表第2号',
    summary:
      'Reserved Shinkansen seat by the station table; 530 yen less without a reserved seat or together with a Green or GranClass seat.',
  },
  shinkansenShortExpress: {
    source: 'fares',
    articleRef: '旅客営業規則 第57条第1項第1号ニ・第125条第1項第1号イ(ニ)',
    summary:
      'Between neighbouring stations and in the listed sections an unreserved seat has a low fixed amount (特定特急券).',
  },
  shinkansenAcrossLines: {
    source: 'fares',
    articleRef: '旅客営業規則 第125条第1項第1号イ(イ)ｆ・ｉ',
    summary:
      'Across Hakata or Shin-Aomori the amounts of both parts are added, less a fixed reduction.',
  },
  conventionalExpress: {
    source: 'fares',
    articleRef: '旅客営業規則 第57条の3第2項・第125条第1項第1号ロ',
    summary:
      'Limited express on conventional lines by operating km, with lower amounts on the listed lines and trains.',
  },
  seasonCharge: {
    source: 'sales',
    articleRef: '旅客営業規則 第57条の3第1項',
    summary:
      'A reserved seat costs 200 yen less in 閑散期, 200 more in 繁忙期 and 400 more in 最繁忙期, by the day of travel.',
  },
  greenCar: {
    source: 'fares',
    articleRef: '旅客営業規則 第130条第1号',
    summary: 'Green Car and GranClass charge on express trains, by operating km.',
  },
  localGreenCar: {
    source: 'fares',
    articleRef: '旅客営業規則 第130条第2号',
    summary: 'Green Car charge on local trains, by operating km.',
  },
  reservedSeat: {
    source: 'fares',
    articleRef: '旅客営業規則 第139条の2',
    summary: 'Reserved seat on a local train.',
  },
  splitBasis: {
    source: 'validity',
    articleRef: '旅客営業規則 第26条・第147条・第157条・第158条',
    summary:
      'No article names split tickets. Each ticket stands on its own, and every part of the journey needs a valid one.',
  },
  connectionFare: {
    source: 'connectionRules',
    articleRef: '旅客連絡運輸規則 第43条・第46条',
    summary:
      'The distances of the JR sections before and after another railway are added up, city zones included; the other railway adds its own fare.',
  },
  connectionIshikawa: {
    source: 'connections',
    articleRef: '取扱細則別表 (402) あいの風とやま鉄道 エ・オ、(403) IRいしかわ鉄道 エ・キ',
    summary:
      'Combinations accepted for through connection over IR Ishikawa Railway (and Ainokaze Toyama Railway).',
  },
  connectionIgr: {
    source: 'connections',
    articleRef: '取扱細則別表 (201)の2 IGRいわて銀河鉄道 エ・オ',
    summary:
      'Combinations accepted for through connection over IGR Iwate Galaxy Railway (and Aoimori Railway).',
  },
  connectionAoimori: {
    source: 'connections',
    articleRef: '取扱細則別表 (201) 青い森鉄道 エ・オ',
    summary: 'Combinations accepted for through connection over Aoimori Railway.',
  },
} as const satisfies Record<string, RuleText>;

export type LongDistanceRule = keyof typeof LONG_DISTANCE_RULES;

export function ruleSourceId(rule: LongDistanceRule): string {
  return LONG_DISTANCE_SOURCES[LONG_DISTANCE_RULES[rule].source].id;
}

/** One explanation step; `reason` defaults to the rule's own summary. */
export function cite(
  rule: LongDistanceRule,
  status: FareExplanationStep['status'] = 'APPLIED',
  reason: string = LONG_DISTANCE_RULES[rule].summary,
): FareExplanationStep {
  const { source: from, articleRef } = LONG_DISTANCE_RULES[rule];
  return {
    ruleId: `jr.long-distance.${rule}`,
    articleRef,
    officialUrl: LONG_DISTANCE_SOURCES[from].url,
    applied: status === 'APPLIED',
    status,
    reason,
  };
}

/** Provenance of a result that applied the given explanation steps. */
export function provenanceOf(steps: readonly FareExplanationStep[]) {
  const ids = new Set(
    steps.map(({ ruleId }) =>
      ruleSourceId(ruleId.replace('jr.long-distance.', '') as LongDistanceRule),
    ),
  );
  return {
    sourceIds: [...ids],
    dataNature: 'manual-verified' as const,
    lastVerifiedAt: RETRIEVED_AT,
  };
}
