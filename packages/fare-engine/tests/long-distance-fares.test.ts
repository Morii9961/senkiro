/**
 * Golden tests of the JR distance fares. Basis of each case, as marked in the research report
 * (`docs/dispatch/phase-4/research/fare-and-passes.md`):
 * 官例 = printed by a JR company, 判 = read from the article, 算 = calculated from official rates.
 */
import { assertCityZoneResult, assertHonestFareQuote, type FareQuote } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import {
  type LongDistanceLeg,
  nozomiReservedTotalYen,
  type OperatingKmSource,
  quoteLongDistanceFare,
  quoteTicketsForRoute,
  resolveCityZones,
  shinkansenGreenChargeYen,
} from '../src/long-distance/index.ts';
import { jrCompanyAddition, jrTariffFare } from '../src/long-distance/tariffs.ts';
import { fareInput, legs, station } from './fixtures/long-distance.ts';

const NO_ROUTE: Pick<OperatingKmSource, 'calculationRoute'> = { calculationRoute: () => null };

function quote(
  route: readonly LongDistanceLeg[],
  options: Parameters<typeof fareInput>[1] = {},
): FareQuote {
  const result = quoteLongDistanceFare(fareInput(route, options));
  assertHonestFareQuote(result);
  return result;
}

const yen = (route: readonly LongDistanceLeg[], options?: Parameters<typeof fareInput>[1]) =>
  quote(route, options).totalAmountYen;

const TOKYO_TO_YUZAWA = legs(
  ['east', 'S', '東京', '大宮', 30.3],
  ['east', 'S', '大宮', '高崎', 74.7],
  ['east', 'S', '高崎', '越後湯沢', 94.2],
);
const SHINAGAWA_TO_TOKYO = legs(['east', 'T', '品川', '東京', 6.8]);

describe('distance fares: research §1', () => {
  it('官例 W p47: Tokyo–Atami is 2,090 yen with JR East and 1,980 with JR Central', () => {
    expect(yen(legs(['east', 'T', '東京', '熱海', 104.6]))).toBe(2090);
    expect(yen(legs(['central', 'S', '東京', '熱海', 104.6]))).toBe(1980);
  });

  it('官例 W p47: Tokyo–Echigo-Yuzawa 199.2 km, 3,520 yen', () => {
    expect(yen(TOKYO_TO_YUZAWA)).toBe(3520);
  });

  it('官例 W p45: Nagoya–Toyohashi 72.4 km, 1,340 yen, no room for the 10 yen charge', () => {
    const route = legs(['central', 'T', '名古屋', '豊橋', 72.4]);
    // Shinjohara, the first station outside the accessibility section, is in the same band.
    const result = quote(route, {
      distances: { ...NO_ROUTE, kmToFirstStationOutside: () => 78.5 },
    });
    expect(result.totalAmountYen).toBe(1340);
    expect(result.breakdown).toHaveLength(1);
  });

  it('gives no Nagoya fare while the limit of the accessibility charge is unknown', () => {
    const result = quote(legs(['central', 'T', '名古屋', '豊橋', 72.4]));
    expect(result.status).toBe('MISSING_DATA');
    expect(result.statusReason).toContain('accessibility');
  });

  it('官例 W p46 + table: the fixed 6,270 yen for 357.2 km beats the formula (6,380)', () => {
    const trunk = { kind: 'trunk', operatingKm: 357.2, fareKm: null } as const;
    expect(jrTariffFare('east', trunk).amountYen).toBe(6270);
    // A neighbouring band without a fixed amount follows the formula.
    expect(jrTariffFare('east', { ...trunk, operatingKm: 360.1 }).amountYen).toBe(6600);
  });

  it('官例 W p45, p46, p49: Honshu amounts of the printed examples', () => {
    const honshu = (operatingKm: number) =>
      jrTariffFare('honshu', { kind: 'trunk', operatingKm, fareKm: null }).amountYen;
    expect([314.4, 72.4, 395.6, 397.2, 758.1, 637].map(honshu)).toEqual([
      5500, 1340, 6600, 6600, 10670, 9790,
    ]);
  });

  it('判: rounds the tax half up in Honshu and always up in JR East', () => {
    const km = { kind: 'trunk', operatingKm: 12, fareKm: null } as const;
    // 13 km × 16.20 = 210.6 → 220, tax 22 → 20; 13 × 16.96 = 220.48 → 230, tax 23 → 30.
    expect(jrTariffFare('honshu', km).amountYen).toBe(240);
    expect(jrTariffFare('east', km).amountYen).toBe(260);
  });

  it('判: changes the rounding between 100.0 and 100.1 km', () => {
    const fare = (operatingKm: number) =>
      jrTariffFare('honshu', { kind: 'trunk', operatingKm, fareKm: null }).amountYen;
    // 95 km × 16.20 = 1,539 → 1,540 + 150; 110 km × 16.20 = 1,782 → 1,800 + 180.
    expect(fare(100)).toBe(1690);
    expect(fare(100.1)).toBe(1980);
  });

  it('判: has the special table for up to 10 km', () => {
    const fare = (company: 'honshu' | 'east', operatingKm: number) =>
      jrTariffFare(company, { kind: 'trunk', operatingKm, fareKm: null }).amountYen;
    expect([3, 3.1, 6, 6.1, 10].map((km) => fare('honshu', km))).toEqual([150, 190, 190, 200, 200]);
    expect([3, 6, 10].map((km) => fare('east', km))).toEqual([160, 200, 210]);
  });
});

describe('local lines', () => {
  it('判: uses the converted km when trunk and local lines are combined', () => {
    const trunk = ['west', 'T', '新山口', '宮野', 50] as const;
    expect(trunk).toHaveLength(5);
    const mixed = jrTariffFare('honshu', { kind: 'mixed', operatingKm: 100, fareKm: 105 });
    expect(mixed.amountYen).toBe(1980);
  });

  it('gives no fare when the converted km are not known', () => {
    const fare = jrTariffFare('honshu', { kind: 'mixed', operatingKm: 40, fareKm: null });
    expect(fare).toMatchObject({ status: 'MISSING_DATA', amountYen: null });
    expect(
      jrTariffFare('kyushu', { kind: 'local', operatingKm: 40, fareKm: null }).amountYen,
    ).toBeNull();
  });

  it('判: has the exceptions of Kyushu for 4 and 11 converted km', () => {
    const local = (operatingKm: number, fareKm: number) =>
      jrTariffFare('kyushu', { kind: 'local', operatingKm, fareKm }).amountYen;
    expect(local(3, 3.3)).toBe(210);
    expect(local(3.6, 4)).toBe(240);
    expect(local(10, 11)).toBe(320);
  });
});

describe('journeys across JR companies: Article 85', () => {
  it('官例 W p45: Kumamoto–Takamatsu 9,790 + 440 + 320 = 10,550 yen', () => {
    const route = legs(
      ['kyushu', 'S', '熊本', '博多', 118.4],
      ['west', 'S', '博多', '岡山', 442],
      ['west', 'T', '岡山', '茶屋町', 14.9],
      ['west', 'T', '茶屋町', '児島', 12.9],
      ['shikoku', 'T', '児島', '宇多津', 18.1],
      ['shikoku', 'T', '宇多津', '高松', 25.9],
    );
    // The printed total is 637 fare-calculation km; the split between the legs is a fixture.
    const km = route.reduce((sum, leg) => sum + (leg.operatingKm ?? 0), 0);
    const last = route.at(3);
    if (last?.operatingKm) {
      last.operatingKm = Math.round((last.operatingKm + 636.6 - km) * 10) / 10;
    }
    const result = quote(route);
    expect(result.totalAmountYen).toBe(10550);
    expect(result.breakdown.map(({ amountYen }) => amountYen)).toEqual([9790, 440, 210, 110]);
  });

  it('算: Tokyo–Atami by Shinkansen and on to Yugawara is 1,980 + 10', () => {
    const base = jrTariffFare('honshu', { kind: 'trunk', operatingKm: 110.1, fareKm: null });
    const east = jrCompanyAddition('east', { kind: 'trunk', operatingKm: 5.5, fareKm: null });
    expect([base.amountYen, east.amountYen]).toEqual([1980, 10]);
    // The two lines Tokyo–Atami are different lines, so this is no turnback.
    const route = legs(
      ['central', 'S', '東京', '熱海', 104.6],
      ['east', 'T', '熱海', '湯河原', 5.5],
    );
    expect(yen(route)).toBe(1990);
  });

  it('gives no addition the article does not describe', () => {
    for (const company of ['hokkaido', 'shikoku'] as const) {
      expect(
        jrCompanyAddition(company, { kind: 'trunk', operatingKm: 8, fareKm: null }).amountYen,
      ).toBeNull();
    }
    expect(
      jrCompanyAddition('kyushu', { kind: 'local', operatingKm: 30, fareKm: 33 }).amountYen,
    ).toBeNull();
  });

  it('判 Article 85-2: adds 220 yen once between Hineno and Kansai Airport', () => {
    const result = quote(
      legs(
        ['west', 'T', '日根野', 'りんくうタウン', 4.2],
        ['west', 'T', 'りんくうタウン', '関西空港', 6.9],
      ),
    );
    const additional = result.breakdown.filter(({ label }) => label.startsWith('Additional'));
    expect(additional.map(({ amountYen }) => amountYen)).toEqual([220]);
  });

  it('gives no fare to an airport when the start of the additional section is not named', () => {
    const result = quote(legs(['hokkaido', 'T', '千歳', '新千歳空港', 5.6]));
    expect(result.status).toBe('MISSING_DATA');
  });
});

describe('city zones: research §2', () => {
  const koiwaToShinKurashiki = legs(
    ['east', 'T', '小岩', '東京', 12.8],
    ['central', 'S', '東京', '新大阪', 552.6],
    ['west', 'S', '新大阪', '新倉敷', 205.5],
  );

  it('官例 W p47 (86+1): Koiwa–Shin-Kurashiki counts from Tokyo: 758.1 km, 10,670 yen, 5 days', () => {
    const result = quote(koiwaToShinKurashiki);
    expect(result).toMatchObject({ totalAmountYen: 10670, validityDays: 5, pathsDiffer: true });
    const zones = resolveCityZones(fareInput(koiwaToShinKurashiki));
    assertCityZoneResult(zones);
    expect(zones).toMatchObject({
      status: 'OK',
      billedOperatingKm: 758.1,
      origin: { outcome: 'applied', zone: { zoneTag: 'city-zone:tokyo' }, centralStationKm: 758.1 },
      destination: { outcome: 'not_in_zone' },
    });
  });

  it('官例 W p44 (86+2): between the Tokyo and Osaka zones both ends are central stations', () => {
    const route = legs(
      ['east', 'T', '蒲田', '川崎', 3.8],
      ['east', 'T', '川崎', '熱海', 86.4],
      ['central', 'T', '熱海', '米原', 341.3],
      ['west', 'T', '米原', '新大阪', 106.7],
      ['west', 'T', '新大阪', '大阪', 3.8],
      ['west', 'T', '大阪', '天王寺', 10.7],
    );
    const tokyo = legs(['east', 'T', '東京', '川崎', 18.2]);
    const zones = resolveCityZones(
      fareInput(route, {
        distances: { calculationRoute: ({ along }) => [...tokyo, ...along.slice(1)] as never },
      }),
    );
    expect(zones).toMatchObject({
      status: 'OK',
      origin: { outcome: 'applied', billedStationId: station('東京', 'east') },
      destination: { outcome: 'applied', billedStationId: station('大阪', 'west') },
      billedOperatingKm: 556.4,
    });
    expect(quote(route).status).toBe('MISSING_DATA');
  });

  it('判 (86−1, 87−1): Kamata–Echigo-Yuzawa keeps its own distance', () => {
    const route = [
      ...legs(['east', 'T', '蒲田', '品川', 7.6]),
      ...SHINAGAWA_TO_TOKYO,
      ...TOKYO_TO_YUZAWA,
    ];
    const zones = resolveCityZones(fareInput(route));
    expect(zones).toMatchObject({
      origin: { outcome: 'distance_out_of_range', centralStationKm: 199.2 },
      billedOperatingKm: 213.6,
    });
  });

  it('判 (86−2): a route that leaves the zone and crosses it again keeps its own distance', () => {
    const route = legs(
      ['east', 'T', '蒲田', '川崎', 3.8],
      ['east', 'T', '川崎', '立川', 35.5],
      ['east', 'T', '立川', '東京', 37.5],
      ['east', 'S', '東京', '大宮', 30.3],
      ['east', 'S', '大宮', '仙台', 321.5],
    );
    expect(resolveCityZones(fareInput(route))).toMatchObject({
      origin: { outcome: 'route_reenters_zone', billedStationId: station('蒲田', 'east') },
      billedOperatingKm: 428.6,
    });
  });

  it('官例 W p47 (87+1): Shinagawa–Echigo-Yuzawa counts from Tokyo: 3,520 yen, 2 days', () => {
    const route = [...SHINAGAWA_TO_TOKYO, ...TOKYO_TO_YUZAWA];
    expect(quote(route)).toMatchObject({ totalAmountYen: 3520, validityDays: 2 });
    expect(resolveCityZones(fareInput(route))).toMatchObject({
      origin: { outcome: 'applied', zone: { zoneTag: 'city-zone:tokyo-yamanote' } },
    });
  });

  it('官例 W p47 (87+2): Ueno–Atami is 1,980 yen by Shinkansen and 2,090 by the other line', () => {
    const toTokyo = legs(['east', 'T', '上野', '東京', 3.6]);
    expect(yen([...toTokyo, ...legs(['central', 'S', '東京', '熱海', 104.6])])).toBe(1980);
    expect(yen([...toTokyo, ...legs(['east', 'T', '東京', '熱海', 104.6])])).toBe(2090);
  });

  it('判 (87−2): Shinagawa–Shin-Kurashiki is a ticket from the Tokyo zone, not Yamanote', () => {
    const zones = resolveCityZones(
      fareInput(
        [
          ...SHINAGAWA_TO_TOKYO.slice(0, 0),
          ...legs(
            ['central', 'S', '品川', '新大阪', 545.8],
            ['west', 'S', '新大阪', '新倉敷', 205.5],
          ),
        ],
        {
          distances: {
            calculationRoute: ({ along }) =>
              [...legs(['central', 'S', '東京', '品川', 6.8]), ...along] as never,
          },
        },
      ),
    );
    expect(zones).toMatchObject({
      origin: { outcome: 'applied', zone: { zoneTag: 'city-zone:tokyo' } },
      billedOperatingKm: 758.1,
    });
  });

  it.each([
    [200, 'distance_out_of_range'],
    [200.1, 'applied'],
  ])('判: %s km from Sendai → %s (strictly more than 200)', (km, outcome) => {
    const route = legs(['east', 'S', '仙台', '盛岡', km]);
    expect(resolveCityZones(fareInput(route))).toMatchObject({ origin: { outcome } });
  });

  it.each([
    [100, 'distance_out_of_range'],
    [100.1, 'applied'],
    [200, 'applied'],
  ])('判: %s km from Tokyo → %s in the Yamanote zone', (km, outcome) => {
    const route = legs(['east', 'T', '東京', '熱海', km]);
    expect(resolveCityZones(fareInput(route))).toMatchObject({
      origin: { outcome, zone: { zoneTag: 'city-zone:tokyo-yamanote' } },
    });
  });

  it('判: Yokohama counts from Shin-Yokohama only when its Shinkansen is used', () => {
    const outward = legs(['central', 'S', '新横浜', '名古屋', 337.2]);
    const [zone] = [resolveCityZones(fareInput(outward))];
    expect(zone).toMatchObject({
      origin: {
        outcome: 'applied',
        zone: { centralStationId: station('新横浜', 'central') },
        centralStationKm: 337.2,
      },
    });
  });

  it('判: prices a trip far below the limit although the central distance is unknown', () => {
    const route = legs(['east', 'T', '新宿', '立川', 27.2]);
    expect(resolveCityZones(fareInput(route)).status).toBe('MISSING_DATA');
    expect(quote(route).status).toBe('OK');
    expect(quote(legs(['east', 'T', '新宿', '大月', 80.1])).status).toBe('MISSING_DATA');
  });

  it('判: both ends in one city are not a zone ticket', () => {
    const route = legs(['west', 'T', '大阪', '天王寺', 10.7]);
    expect(resolveCityZones(fareInput(route))).toMatchObject({
      origin: { outcome: 'same_zone' },
      destination: { outcome: 'same_zone' },
    });
  });

  it('判 Article 88: Shin-Osaka–Himeji counts from Osaka', () => {
    const route = legs(['west', 'S', '新大阪', '岡山', 180.3]);
    const viaHimeji = legs(
      ['west', 'S', '新大阪', '姫路', 91.7],
      ['west', 'S', '姫路', '岡山', 88.6],
    );
    expect(quote(route).explanation.some(({ ruleId }) => ruleId.includes('Himeji'))).toBe(false);
    expect(quote(viaHimeji).status).toBe('MISSING_DATA');
    const counted = quote(viaHimeji, {
      distances: {
        calculationRoute: () =>
          legs(['west', 'T', '大阪', '姫路', 87.9], ['west', 'S', '姫路', '岡山', 88.6]),
      },
    });
    expect(counted.pathDiffSummary).toContain('176.5 km');
  });
});

describe('prescribed distances: research §3', () => {
  const niigataToTsudanuma = legs(
    ['east', 'S', '新潟', '大宮', 303.6],
    ['east', 'S', '大宮', '上野', 26.7],
    ['east', 'S', '上野', '東京', 3.6],
    ['east', 'T', '東京', '錦糸町', 4.8],
    ['east', 'T', '錦糸町', '亀戸', 1.5],
    ['east', 'T', '亀戸', '津田沼', 20.4],
  );
  const centralTokyo: OperatingKmSource = {
    ...NO_ROUTE,
    kmThroughCentralTokyo: ({ fromStationId, toStationId }) => {
      const key = [fromStationId, toStationId].map((id) =>
        ['赤羽', '上野', '東京', '錦糸町'].find((name) => station(name, 'east') === id),
      );
      return { '赤羽-上野': 9.6, '赤羽-錦糸町': 14.6 }[key.join('-')] ?? null;
    },
  };

  it('官例 W p46 (70+1): Niigata–Tsudanuma by way of Tokyo (360.6 km) counts 357.2: 6,270 yen', () => {
    const result = quote(niigataToTsudanuma, { distances: centralTokyo });
    expect(result.totalAmountYen).toBe(6270);
    expect(result.pathDiffSummary).toContain('357.2 km');
  });

  it('判 (70+2): another way through central Tokyo costs the same', () => {
    const viaAkihabara = [
      ...niigataToTsudanuma.slice(0, 2),
      ...legs(['east', 'T', '上野', '秋葉原', 1.6], ['east', 'T', '秋葉原', '錦糸町', 3.4]),
      ...niigataToTsudanuma.slice(4),
    ];
    expect(quote(viaAkihabara, { distances: centralTokyo }).totalAmountYen).toBe(6270);
  });

  it('官例 K 1101 (69+2): both lines between Tokyo and Soga count 43.0 km', () => {
    const beyond = ['east', 'T', '蘇我', '木更津', 31.3] as const;
    const byKeiyo = legs(
      ['east', 'T', '東京', '八丁堀', 1.2],
      ['east', 'T', '八丁堀', '蘇我', 41.8],
      beyond,
    );
    const bySobu = legs(
      ['east', 'T', '東京', '錦糸町', 4.8],
      ['east', 'T', '錦糸町', '蘇我', 38.2],
      beyond,
    );
    expect(yen(byKeiyo)).toBe(yen(bySobu));
    expect(yen(byKeiyo)).not.toBeNull();
  });

  it('gives no fare through central Tokyo without the shortest distance', () => {
    const result = quote(niigataToTsudanuma);
    expect(result.status).toBe('MISSING_DATA');
    expect(result.statusReason).toContain('central Tokyo');
  });

  it('refuses a route that jumps over the edge of central Tokyo', () => {
    const route = [
      ...niigataToTsudanuma.slice(0, 3),
      ...legs(['east', 'T', '東京', '津田沼', 26.7]),
    ];
    expect(quote(route, { distances: centralTokyo }).status).toBe('MISSING_DATA');
  });

  it('官例 K 1101 (69+1): the Saikyo Line between Akabane and Omiya counts 17.1 km', () => {
    const result = quote(
      legs(
        ['east', 'T', '赤羽', '戸田公園', 5.5],
        ['east', 'T', '戸田公園', '大宮', 12.5],
        ['east', 'T', '大宮', '宇都宮', 79.2],
      ),
      { distances: { calculationRoute: () => legs(['east', 'T', '東京', '宇都宮', 109.5]) } },
    );
    expect(result.pathDiffSummary).toContain('96.3 km');
  });

  it('判 (69−1): a route over both lines keeps its own distance', () => {
    const result = quote(
      legs(
        ['west', 'T', '京都', '山科', 5.5],
        ['west', 'T', '山科', '近江今津', 47.7],
        ['west', 'T', '近江今津', '近江塩津', 26.4],
        ['west', 'T', '近江塩津', '米原', 31.4],
      ),
    );
    expect(result.explanation.some(({ ruleId }) => ruleId.includes('designated'))).toBe(false);
  });

  it('官例 W p45 (68+1): Toyohashi–Kusatsu–Tsuge–Nagoya–Toyohashi takes two tickets', () => {
    const route = legs(
      ['central', 'T', '豊橋', '名古屋', 72.4],
      ['central', 'T', '名古屋', '米原', 79.9],
      ['west', 'T', '米原', '草津', 45.5],
      ['west', 'T', '草津', '柘植', 36.7],
      ['west', 'T', '柘植', '亀山', 20],
      ['central', 'T', '亀山', '名古屋', 59.9],
      ['central', 'T', '名古屋', '豊橋', 72.4],
    );
    const distances = { ...NO_ROUTE, kmToFirstStationOutside: () => 78.5 };
    const tickets = quoteTicketsForRoute(fareInput(route, { distances }));
    expect(tickets.map(({ totalAmountYen }) => totalAmountYen)).toEqual([5500, 1340]);
    const single = quote(route, {
      distances,
      request: { destinationStationId: station('豊橋', 'central') },
    });
    expect(single.status).toBe('NOT_APPLICABLE');
  });

  it('官例 W p49 (68−2): Tokyo–Nagoya–Tajimi is one ticket of 395.6 km, 6,600 yen', () => {
    const result = quote(
      legs(
        ['central', 'S', '東京', '名古屋', 366],
        ['central', 'T', '名古屋', '金山', 3.3],
        ['central', 'T', '金山', '多治見', 32.9],
      ),
    );
    expect(result).toMatchObject({ totalAmountYen: 6600, status: 'OK' });
    expect(result.pathDiffSummary).toContain('395.6 km');
  });

  it('判: a turnback that is not a listed branch station takes two tickets', () => {
    const route = legs(
      ['central', 'S', '新横浜', '静岡', 151.4],
      ['central', 'T', '静岡', '東静岡', 2.5],
    );
    expect(quote(route).status).toBe('NOT_APPLICABLE');
    expect(quoteTicketsForRoute(fareInput(route))).toHaveLength(2);
  });

  it('判 Article 68 (4): cuts between the two lines at Kokura only when they run side by side', () => {
    const tickets = (...route: Parameters<typeof legs>) =>
      quoteTicketsForRoute(fareInput(legs(...route), { distances: NO_ROUTE })).length;
    expect(tickets(['west', 'S', '新下関', '小倉', 19], ['kyushu', 'T', '小倉', '門司', 5.5])).toBe(
      2,
    );
    expect(
      tickets(['west', 'S', '博多', '小倉', 55.9], ['kyushu', 'T', '小倉', '西小倉', 0.8]),
    ).toBe(2);
    expect(
      tickets(['west', 'S', '新下関', '小倉', 19], ['kyushu', 'T', '小倉', '西小倉', 0.8]),
    ).toBe(1);
  });

  it('判: notices a loop closed at a station the Shinkansen runs past', () => {
    const tickets = quoteTicketsForRoute(
      fareInput(
        legs(
          ['central', 'S', '名古屋', '京都', 147.6],
          ['west', 'T', '京都', '山科', 5.5],
          ['west', 'T', '山科', '近江塩津', 74.1],
          ['west', 'T', '近江塩津', '米原', 31.4],
          ['central', 'T', '米原', '大垣', 35.9],
        ),
        { distances: NO_ROUTE },
      ),
    );
    expect(tickets).toHaveLength(2);
    // The other way round the loop closes where the Shinkansen does not stop.
    const onward = legs(
      ['central', 'T', '大垣', '米原', 35.9],
      ['west', 'T', '米原', '近江塩津', 31.4],
      ['west', 'T', '近江塩津', '山科', 74.1],
      ['west', 'T', '山科', '京都', 5.5],
      ['central', 'S', '京都', '岐阜羽島', 119],
    );
    expect(quote(onward).status).toBe('UNSUPPORTED');
  });

  it('判: the way to the central station does not count as a turnback', () => {
    const route = [...legs(['east', 'T', '上野', '東京', 3.6]), ...TOKYO_TO_YUZAWA];
    expect(quote(route)).toMatchObject({ status: 'OK', totalAmountYen: 3520 });
  });
});

describe('fares of single sections', () => {
  it('判: the urban section around Osaka has its own rates and a 10 yen charge', () => {
    const osakaToTennoji = quote(legs(['west', 'T', '大阪', '天王寺', 10.7]));
    expect(osakaToTennoji.breakdown.map(({ amountYen }) => amountYen)).toEqual([230, 10]);
    const osakaToSannomiya = quote(legs(['west', 'T', '大阪', '三ノ宮', 30.6]));
    expect(osakaToSannomiya.totalAmountYen).toBe(420);
    const kyotoToOsaka = quote(legs(['west', 'T', '京都', '大阪', 42.8]));
    expect(kyotoToOsaka.totalAmountYen).toBe(580);
  });

  it('判 Article 80: Kyoto–Shin-Kobe by Shinkansen has the fixed fare Kyoto–Kobe', () => {
    const route = legs(
      ['central', 'S', '京都', '新大阪', 39],
      ['west', 'S', '新大阪', '新神戸', 36.9],
    );
    expect(yen(route)).toBe(1110);
  });

  it('判 Article 79-2: Tokyo–Shinagawa by Shinkansen is 170 yen plus the charge', () => {
    expect(yen(legs(['central', 'S', '東京', '品川', 6.8]))).toBe(180);
  });

  it('判 Article 79: Shinjuku–Hachioji has a fixed fare', () => {
    expect(yen(legs(['east', 'T', '新宿', '八王子', 37.1]))).toBe(620);
  });

  it('判 Article 16-5: no ticket between Kita-Senju and Ayase', () => {
    expect(quote(legs(['east', 'T', '北千住', '綾瀬', 2.5])).status).toBe('NOT_APPLICABLE');
  });
});

describe('what stays without an amount', () => {
  const route = legs(['central', 'S', '東京', '熱海', 104.6]);

  it('knows the fare tables from 2026-03-14, by the day of purchase', () => {
    const request = { travelDate: '2026-04-01' };
    expect(quote(route, { purchaseDate: '2026-03-13', request }).status).toBe('STALE_RULE');
    expect(quote(route, { purchaseDate: '2026-03-14', request }).status).toBe('OK');
  });

  it('does not price IC cards, unknown distances, other railways or broken input', () => {
    expect(quote(route, { request: { ticketType: 'ic_card' } }).status).toBe('UNSUPPORTED');
    const [leg] = route;
    if (leg === undefined) {
      throw new Error('fixture');
    }
    expect(quote([{ ...leg, operatingKm: null }])).toMatchObject({
      status: 'MISSING_DATA',
      totalAmountYen: null,
    });
    expect(quote([{ ...leg, lineClass: 'unknown' }]).status).toBe('MISSING_DATA');
    expect(quote([{ ...leg, operatorId: 'sk:operator:jp:ksj-7905d55484' }]).status).toBe(
      'NOT_APPLICABLE',
    );
    expect(quote(route, { purchaseDate: '2026-02-30' }).status).toBe('ERROR');
    expect(quote(route, { purchaseDate: '2026-12-26' }).status).toBe('ERROR');
    expect(quote([...route, ...legs(['east', 'T', '横浜', '川崎', 10])]).status).toBe('ERROR');
  });
});

describe('announced revisions: research §9.2', () => {
  it('官例: Nozomi totals change with the day of purchase', () => {
    expect(nozomiReservedTotalYen('東京', '新大阪', '2026-12-22')).toBe(14720);
    expect(nozomiReservedTotalYen('東京', '新大阪', '2027-06-30')).toBe(14720);
    expect(nozomiReservedTotalYen('東京', '新大阪', '2027-07-01')).toBe(15420);
    expect(
      (
        [
          ['東京', '名古屋'],
          ['東京', '岡山'],
          ['広島', '東京'],
          ['新大阪', '広島'],
          ['新大阪', '博多'],
        ] as const
      ).map(([from, to]) => [
        nozomiReservedTotalYen(from, to, '2027-06-30'),
        nozomiReservedTotalYen(from, to, '2027-07-01'),
      ]),
    ).toEqual([
      [11300, 11880],
      [17770, 18530],
      [19760, 20620],
      [10950, 11210],
      [16020, 16300],
    ]);
  });

  it('has no Nozomi total for a pair the announcement does not print', () => {
    expect(nozomiReservedTotalYen('名古屋', '新大阪', '2027-07-01')).toBeNull();
  });

  it('官例: the Green Car charge changes with the day of travel', () => {
    const on = (date: string) =>
      [100, 200, 400, 600, 800, 800.1].map((km) => shinkansenGreenChargeYen(km, date));
    expect(on('2027-12-14')).toEqual([1300, 2800, 4190, 5400, 6600, 7790]);
    expect(on('2027-12-15')).toEqual([2100, 4500, 6700, 8400, 10400, 12300]);
    expect(shinkansenGreenChargeYen(500, 'soon')).toBeNull();
  });
});
