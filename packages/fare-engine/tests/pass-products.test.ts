import { assertPassProductDetail, isSkId } from '@senkiro/contracts';
import { JAPAN_LINES, JAPAN_OPERATORS } from '@senkiro/data-japan/lines';
import { JAPAN_STATIONS } from '@senkiro/data-japan/stations';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { kantoTrackGraph } from '@senkiro/data-kansai/kanto-preview';
import { describe, expect, it } from 'vitest';
import { PASS_DEFINITIONS, PASS_PRODUCTS, PASS_SOURCES } from '../src/passes/index.ts';
import { LINE_TABLES } from '../src/passes/line-tables.ts';
import { SECTION_TABLES } from '../src/passes/section-tables.ts';
import { linesOf, type SectionTable, sectionStations } from '../src/passes/terms.ts';
import { pricesOf } from './fixtures/pass-trip.ts';

const regionalSegments = [...kansaiTrackGraph.segments, ...kantoTrackGraph.segments];
const regionalLines = new Set(regionalSegments.flatMap(({ railLineIds }) => railLineIds));
const nationalLines = new Map(JAPAN_LINES.map((line) => [line.id as string, line]));
const stationNames = new Map<string, string>(
  [
    ...kansaiTrackGraph.stations.map(({ id, names }) => [id, names.ja ?? ''] as const),
    ...kantoTrackGraph.stations.map(({ id, names }) => [id, names.ja ?? ''] as const),
    ...JAPAN_STATIONS.map(({ id, nameJa }) => [id, nameJa] as const),
  ].map(([id, name]) => [id, name]),
);
const plain = (name: string) =>
  name
    .normalize('NFKC')
    .replaceAll('ケ', 'ヶ')
    .replace(/\(.*?\)/g, '');
const bySlug = (slug: string) => {
  const found = PASS_DEFINITIONS.find(({ product }) => product.id === `sk:pass:jp:${slug}`);
  if (found === undefined) {
    throw new Error(slug);
  }
  return found;
};

describe('pass products', () => {
  it.each(PASS_PRODUCTS.map((product) => [product.id, product] as const))(
    '%s satisfies the contract',
    (_, product) => {
      expect(() => assertPassProductDetail(product)).not.toThrow();
      expect(product.provenance.sourceIds.length).toBeGreaterThan(0);
      expect(product.names.ja && product.names.en && product.names.zh).toBeTruthy();
      expect(isSkId(product.issuerOperatorId, 'operator')).toBe(true);
    },
  );

  it('cites a registered official page for every price, requirement and rule', () => {
    const urls = new Set<string>(Object.values(PASS_SOURCES).map(({ url }) => url));
    for (const { product, terms } of PASS_DEFINITIONS) {
      const cited = [
        ...product.prices.map(({ citation }) => citation),
        ...(product.requirements ?? []).flat().map(({ citation }) => citation),
        ...product.coverageRules.map(({ citation }) => citation),
        ...terms.corridors.map(({ clause }) => clause),
        ...terms.open.map(({ clause }) => clause),
        terms.area,
        terms.trains,
        terms.charges,
        terms.validity,
        terms.purchase,
      ];
      expect(cited.filter(({ officialUrl }) => !urls.has(officialUrl))).toEqual([]);
    }
  });

  it('names lines, stations and segments that exist', () => {
    const lineIds = Object.keys(LINE_TABLES).flatMap((group) =>
      linesOf(group as keyof typeof LINE_TABLES),
    );
    const known = (id: string) => nationalLines.has(id) || regionalLines.has(id as never);
    expect(lineIds.filter((id) => !known(id))).toEqual([]);
    for (const table of Object.keys(SECTION_TABLES) as SectionTable[]) {
      for (const [name, ids] of sectionStations(table)) {
        expect(ids.map((id) => plain(stationNames.get(id) ?? '?'))).toEqual(ids.map(() => name));
      }
    }
    const segmentIds = new Set<string>(regionalSegments.map(({ id }) => id));
    for (const product of PASS_PRODUCTS) {
      expect(product.coveredLineIds.filter((id) => !known(id))).toEqual([]);
      expect(product.coveredSegmentIds.filter((id) => !segmentIds.has(id))).toEqual([]);
    }
  });

  it('knows every line of the railways it judges, and every regional line', () => {
    const inTables = new Set<string>(
      Object.keys(LINE_TABLES).flatMap((group) => linesOf(group as keyof typeof LINE_TABLES)),
    );
    expect([...regionalLines].filter((id) => !inTables.has(id))).toEqual([]);
    const judged =
      /^(北海道|東日本|東海|西日本|四国|九州)旅客鉄道|^東京地下鉄|^東京都$|^大阪市高速/;
    const missing = JAPAN_LINES.filter(
      ({ id, operatorNameJa }) =>
        judged.test(operatorNameJa.normalize('NFKC')) && !inTables.has(id),
    );
    expect(missing.map(({ nameJa }) => nameJa)).toEqual([]);
    expect(JAPAN_OPERATORS.length).toBeGreaterThan(100);
  });

  it('lists exactly the regional segments that its station tables put inside the area', () => {
    for (const { product, terms } of PASS_DEFINITIONS) {
      const inside = regionalSegments.filter(({ railLineIds, fromStationId, toStationId }) =>
        terms.parts.some(
          ({ lines, stations }) =>
            railLineIds.some((id) => lines.has(id)) &&
            stations.has(fromStationId) &&
            stations.has(toStationId),
        ),
      );
      const listed = product.coveredSegmentIds;
      const expected = inside
        .filter(({ railLineIds }) => !railLineIds.some((id) => terms.lines.has(id)))
        .map(({ id }) => id);

      expect([...listed].sort()).toEqual([...expected].sort());
    }
  });
});

describe('areas of the JR West passes', () => {
  /** Lines of JR West that the official map leaves out. */
  const outside: Record<string, string> = {
    'kansai-wide-area-pass-5':
      '境線 芸備線 木次線 福塩線 可部線 呉線 岩徳線 山口線 宇部線 小野田線 美祢線 博多南線 七尾線 氷見線 城端線 高山線 大糸線 越美北線 北陸新幹線',
    'sanyo-sanin-area-pass-7': '七尾線 氷見線 城端線 高山線 大糸線 越美北線 北陸新幹線',
    'hokuriku-arch-pass-7':
      '境線 芸備線 木次線 福塩線 可部線 呉線 岩徳線 山口線 宇部線 小野田線 美祢線 博多南線 山陽新幹線 赤穂線 伯備線 吉備線 宇野線 本四備讃線 姫新線 因美線 津山線 播但線 加古川線 桜井線 和歌山線 紀勢線',
  };

  it.each(Object.entries(outside))('%s classifies all 51 lines of JR West', (slug, names) => {
    const { terms } = bySlug(slug);
    const west = JAPAN_LINES.filter(({ operatorNameJa }) => operatorNameJa === '西日本旅客鉄道');
    expect(west).toHaveLength(51);
    const mentioned = (id: string) =>
      [
        terms.lines,
        ...terms.parts.map(({ lines }) => lines),
        ...terms.open.map((o) => o.lines),
      ].some((lines) => lines.has(id as never));
    const left = west.filter(({ id }) => !mentioned(id)).map(({ nameJa }) => nameJa);
    expect(left.sort()).toEqual(names.split(' ').sort());
  });
});

describe('published prices', () => {
  const golden: [slug: string, prices: string[]][] = [
    ...(
      [
        ['ordinary-7', 50000, 25000, 53000, 27000],
        ['ordinary-14', 80000, 40000, 84000, 42000],
        ['ordinary-21', 100000, 50000, 105000, 53000],
        ['green-7', 70000, 35000, 74000, 37000],
        ['green-14', 110000, 55000, 116000, 58000],
        ['green-21', 140000, 70000, 147000, 74000],
      ] as const
    ).map(([slug, adult, child, agentAdult, agentChild]): [string, string[]] => [
      `japan-rail-pass-${slug}`,
      [
        `adult official_online any 2026-04-09.. ${adult}`,
        `child official_online any 2026-04-09.. ${child}`,
        `adult overseas_agent any 2026-10-01.. ${agentAdult}`,
        `child overseas_agent any 2026-10-01.. ${agentChild}`,
      ],
    ]),
    [
      'kansai-wide-area-pass-5',
      ['adult any any 2025-12-01.. 12000', 'child any any 2025-12-01.. 6000'],
    ],
    [
      'hokuriku-arch-pass-7',
      [
        'adult any any ..2026-03-13 30000',
        'child any any ..2026-03-13 null',
        'adult any any 2026-03-14.. 35000',
        'child any any 2026-03-14.. 17500',
      ],
    ],
    [
      'sanyo-sanin-area-pass-7',
      ['adult any any 2023-10-01.. 23000', 'child any any 2023-10-01.. 11500'],
    ],
    ...([2, 3] as const).map((days): [string, string[]] => [
      `kansai-railway-pass-lite-${days}`,
      [
        `adult any any 2026-10-01..2027-03-31 ${days === 2 ? 5200 : 6500}`,
        'child any any 2026-10-01..2027-03-31 null',
      ],
    ]),
    ...(
      [
        [24, 800, 1000, 500],
        [48, 1200, 1500, 750],
        [72, 1500, 2000, 1000],
      ] as const
    ).map(([hours, before, adult, child]): [string, string[]] => [
      `tokyo-subway-ticket-${hours}h`,
      [
        `adult any any ..2026-03-13 ${before}`,
        'child any any ..2026-03-13 null',
        `adult any any 2026-03-14.. ${adult}`,
        `child any any 2026-03-14.. ${child}`,
      ],
    ]),
    [
      'osaka-metro-enjoy-eco-card',
      [
        'adult any weekday 2023-04-01.. 820',
        'child any weekday 2023-04-01.. 310',
        'adult any saturday_holiday 2023-04-01.. 620',
        'child any saturday_holiday 2023-04-01.. 310',
      ],
    ],
    ...([3, 5] as const).map((days): [string, string[]] => {
      const amount = days === 3 ? 10000 : 12050;
      const ends = days === 3 ? ['04-08', '09-06', '01-09'] : ['04-06', '09-04', '01-07'];
      return [
        `seishun-18-ticket-${days}`,
        [
          `2026-02-13..2026-${ends[0]}`,
          `2026-07-03..2026-${ends[1]}`,
          `2026-11-27..2027-${ends[2]}`,
        ].flatMap((period) => [
          `adult any any ${period} ${amount}`,
          `child any any ${period} ${amount}`,
        ]),
      ];
    }),
  ];

  it('covers every product', () => {
    expect(golden.map(([slug]) => `sk:pass:jp:${slug}`)).toEqual(PASS_PRODUCTS.map(({ id }) => id));
  });

  it.each(golden)('%s', (slug, prices) => {
    expect(pricesOf(bySlug(slug).product.prices)).toEqual(prices);
  });

  it('has the main prices of the NOZOMI MIZUHO Ticket', () => {
    const [rule] = bySlug('japan-rail-pass-ordinary-7').product.coverageRules;
    if (rule?.kind !== 'train_supplement') {
      throw new Error('no supplement rule');
    }
    const price = (from: string, to: string, category = 'adult') =>
      rule.amounts.find(
        ({ fromStationId, toStationId, travellerCategory }) =>
          plain(stationNames.get(fromStationId) ?? '') === from &&
          plain(stationNames.get(toStationId) ?? '') === to &&
          travellerCategory === category,
      )?.amountYen;
    expect(price('東京', '名古屋')).toBe(4180);
    expect(price('東京', '京都駅') ?? price('東京', '京都')).toBe(4960);
    expect(price('東京', '新大阪')).toBe(4960);
    expect(price('東京', '広島')).toBe(6500);
    expect(price('新大阪', '博多')).toBe(4960);
    expect(price('博多', '鹿児島中央')).toBe(5150);
    expect(price('小倉', '久留米')).toBe(1860);
    expect(price('小倉', '久留米', 'child')).toBe(920);
    expect(price('東京', '久留米')).toBeUndefined();
    expect(price('東京', '品川')).toBeUndefined();
  });
});
