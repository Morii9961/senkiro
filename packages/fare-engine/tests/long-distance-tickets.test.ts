/**
 * Stopovers, validity, split tickets, parallel lines and connecting railways. Basis of each case,
 * as marked in `docs/dispatch/phase-4/research/fare-and-passes.md`: 官例 = printed by a JR
 * company, 判 = read from the article, 算 = calculated from official rates.
 */
import { assertSplitTicketResult, assertStopoverResult } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import {
  CONNECTING_RAILWAYS,
  decideParallelRide,
  type LongDistanceLeg,
  type OtherRailwayFare,
  type ParallelRide,
  quoteLongDistanceFare,
  quoteSplitTickets,
  quoteThroughConnection,
  resolveStopover,
  splitRouteAt,
} from '../src/long-distance/index.ts';
import { fareInput, legs, station } from './fixtures/long-distance.ts';

/** Tokyo to Osaka on the conventional line; both ends lie in a city zone. */
const TOKYO_TO_OSAKA = legs(
  ['east', 'T', '東京', '蒲田', 14.4],
  ['east', 'T', '蒲田', '川崎', 3.8],
  ['east', 'T', '川崎', '熱海', 86.4],
  ['central', 'T', '熱海', '静岡', 75.6],
  ['central', 'T', '静岡', '名古屋', 185.8],
  ['central', 'T', '名古屋', '米原', 79.9],
  ['west', 'T', '米原', '京都', 67.7],
  ['west', 'T', '京都', '吹田', 35.2],
  ['west', 'T', '吹田', '大阪', 7.6],
);

function stopover(
  route: readonly LongDistanceLeg[],
  stopoverStationIds: Parameters<typeof resolveStopover>[0]['stopoverStationIds'] = [],
  options: Parameters<typeof fareInput>[1] & { isUsedWithOtherTickets?: boolean } = {},
) {
  const { isUsedWithOtherTickets = false, ...rest } = options;
  const result = resolveStopover({
    ...fareInput(route, rest),
    stopoverStationIds,
    isUsedWithOtherTickets,
  });
  assertStopoverResult(result, stopoverStationIds);
  return result;
}

describe('stopovers and validity: research §4', () => {
  it('官例 W p44 (T+1): a Tokyo zone–Osaka zone ticket stops anywhere from Kawasaki to Suita', () => {
    const stations = [
      station('川崎', 'east'),
      station('静岡', 'central'),
      station('京都', 'west'),
      station('吹田', 'west'),
    ];
    const result = stopover(TOKYO_TO_OSAKA, stations);
    expect(result).toMatchObject({ status: 'OK', stopoverAllowed: true, refusal: null });
    expect(result.stations.map(({ allowed }) => allowed)).toEqual([true, true, true, true]);
    expect(result.validityDays).toBe(4);
  });

  it('官例 W p44 (T−1): the same ticket does not stop at Kamata, inside the Tokyo zone', () => {
    const result = stopover(TOKYO_TO_OSAKA, [station('蒲田', 'east')]);
    expect(result.stopoverAllowed).toBe(true);
    expect(result.stations).toEqual([
      { stationId: station('蒲田', 'east'), allowed: false, refusal: 'within_ticket_zone' },
    ]);
    expect(result.explanation.map(({ articleRef }) => articleRef)).toContain(
      '旅客営業規則 第165条・第166条',
    );
  });

  it('判 (T+2): Okayama–Nagoya–Gifu, 397.2 km, stops at Nagoya and is valid for 3 days', () => {
    const route = legs(
      ['west', 'S', '岡山', '新大阪', 180.3],
      ['central', 'S', '新大阪', '名古屋', 186.6],
      ['central', 'T', '名古屋', '岐阜', 30.3],
    );
    const result = stopover(route, [station('名古屋', 'central')]);
    expect(result).toMatchObject({ status: 'OK', stopoverAllowed: true, validityDays: 3 });
    expect(result.stations[0]?.allowed).toBe(true);
  });

  it('判 (T−2): 100.0 km has no stopover, 100.1 km has one', () => {
    const route = (km: number) =>
      legs(['west', 'T', '岡山', '福山', 58.1], ['west', 'T', '福山', '三原', km - 58.1]);
    const fukuyama = [station('福山', 'west')];
    const short = stopover(route(100), fukuyama);
    expect(short).toMatchObject({
      stopoverAllowed: false,
      refusal: 'distance_too_short',
      validityDays: 1,
    });
    expect(short.stations[0]).toMatchObject({ allowed: false, refusal: 'distance_too_short' });
    const long = stopover(route(100.1), fukuyama);
    expect(long).toMatchObject({ stopoverAllowed: true, validityDays: 2 });
    expect(long.stations[0]?.allowed).toBe(true);
  });

  it('判 (T−3, V−2): Tokyo–Mito stays in the suburban area: no stopover, 1 day', () => {
    const route = legs(
      ['east', 'T', '東京', '日暮里', 5.8],
      ['east', 'T', '日暮里', '水戸', 115.3],
    );
    const result = stopover(route, [station('日暮里', 'east')]);
    expect(result).toMatchObject({
      status: 'OK',
      stopoverAllowed: false,
      refusal: 'within_suburban_area',
      validityDays: 1,
    });
  });

  it('判 (V+1): 199.2 km by Shinkansen from Shinagawa is outside the area: 2 days', () => {
    const route = legs(
      ['east', 'T', '品川', '東京', 6.8],
      ['east', 'S', '東京', '高崎', 105],
      ['east', 'S', '高崎', '越後湯沢', 94.2],
    );
    const result = stopover(route, [station('高崎', 'east'), station('東京', 'east')]);
    expect(result).toMatchObject({ stopoverAllowed: true, validityDays: 2 });
    // Tokyo lies in the Yamanote zone printed on this ticket.
    expect(result.stations.map(({ refusal }) => refusal)).toEqual([null, 'within_ticket_zone']);
  });

  it.each([
    ['Tokyo', legs(['east', 'T', '東京', '塩尻', 222.1], ['east', 'T', '塩尻', '松本', 13.3])],
    ['Osaka', legs(['west', 'T', '大阪', '米原', 110.5], ['west', 'T', '米原', '長浜', 7.7])],
    ['Osaka', legs(['west', 'S', '新大阪', '京都', 39], ['west', 'T', '京都', '近江塩津', 93.6])],
    ['Fukuoka', legs(['kyushu', 'T', '門司港', '鳥栖', 106.8])],
    ['Niigata', legs(['east', 'T', '直江津', '新潟', 136.3], ['east', 'T', '新潟', '村上', 59.6])],
    ['Sendai', legs(['east', 'T', '福島', '新庄', 148.6])],
  ])('判 (V−2): over 100 km inside the %s area are valid for one day', (_, route) => {
    expect(stopover(route)).toMatchObject({
      status: 'OK',
      refusal: 'within_suburban_area',
      validityDays: 1,
    });
  });

  it.each([
    ['Tokyo', legs(['east', 'T', '東京', '塩尻', 222.1], ['central', 'T', '塩尻', '洗馬', 4.2]), 3],
    ['Osaka', legs(['west', 'S', '米原', '新神戸', 143.6]), 2],
    ['Fukuoka', legs(['west', 'S', '小倉', '博多', 67.2], ['kyushu', 'T', '博多', '鳥栖', 35]), 2],
    ['Niigata', legs(['east', 'S', '長岡', '新潟', 63.3], ['east', 'T', '新潟', '村上', 59.6]), 2],
    ['Sendai', legs(['east', 'S', '福島', '仙台', 79], ['east', 'T', '仙台', '小牛田', 43.2]), 2],
  ])(
    '判 (V+1): leaving the %s area, by line or by Shinkansen, ends the one day',
    (_, route, days) => {
      expect(stopover(route)).toMatchObject({ status: 'OK', refusal: null, validityDays: days });
    },
  );

  it('判 Article 156 (2) ホ: a limited express Fukushima–Shinjo leaves the Sendai area', () => {
    const local = legs(['east', 'T', '福島', '山形', 87.1], ['east', 'T', '山形', '新庄', 61.5]);
    const tsubasa = local.map((leg) => ({ ...leg, isLimitedExpress: true }));
    expect(stopover(local).validityDays).toBe(1);
    expect(stopover(tsubasa)).toMatchObject({ refusal: null, validityDays: 2 });
    // The Hitachi between Iwanuma and Sendai is not excepted.
    const hitachi = legs(
      ['east', 'T', '小高', '岩沼', 63.2],
      ['east', 'T', '岩沼', '一ノ関', 110.9],
    ).map((leg) => ({ ...leg, isLimitedExpress: true }));
    expect(stopover(hitachi).validityDays).toBe(1);
  });

  it.each([
    [200, 2],
    [200.1, 3],
    [400, 3],
    [400.1, 4],
    [758.1, 5],
  ])('判 (V−1, V+2): %s km are valid for %i days', (km, days) => {
    const route = legs(['west', 'T', '岡山', '下関', km]);
    expect(stopover(route).validityDays).toBe(days);
  });

  it('refuses stations off the route and the ends of the ticket', () => {
    const route = legs(['west', 'S', '岡山', '広島', 161.7]);
    const result = stopover(route, [
      station('尾道', 'west'),
      station('岡山', 'west'),
      station('広島', 'west'),
    ]);
    expect(result.stations.map(({ refusal }) => refusal)).toEqual([
      'station_not_on_route',
      'other_rule',
      'other_rule',
    ]);
    expect(result.explanation.some(({ status }) => status === 'WARNING')).toBe(true);
  });

  it('官例 W p44: names the change on foot that Kobe still allows', () => {
    const route = legs(
      ['west', 'S', '広島', '新神戸', 305.1],
      ['west', 'S', '新神戸', '新大阪', 36.9],
      ['central', 'S', '新大阪', '名古屋', 186.6],
    );
    const toKobe = legs(['west', 'S', '広島', '新神戸', 305.1]);
    const result = stopover(toKobe, [station('新神戸', 'west')], {
      distances: { calculationRoute: () => legs(['west', 'T', '神戸', '広島', 302.3]) },
    });
    expect(result.stations[0]).toMatchObject({ allowed: false, refusal: 'within_ticket_zone' });
    const notes = result.explanation.filter(({ status }) => status === 'WARNING');
    expect(notes.map(({ reason }) => reason).join()).toContain('on foot');
    // A ticket that only passes Kobe stops there like anywhere else.
    expect(stopover(route, [station('新神戸', 'west')]).stations[0]?.allowed).toBe(true);
  });

  it('判 (70−2): warns that a stop on a detour in central Tokyo changes the ticket', () => {
    const route = legs(['east', 'T', '赤羽', '大宮', 17.1], ['east', 'T', '大宮', '新白河', 155.1]);
    const viaTabata = [...legs(['east', 'T', '日暮里', '赤羽', 7.4]), ...route];
    const result = stopover(viaTabata, [station('赤羽', 'east')], {
      distances: {
        calculationRoute: () => [...legs(['east', 'T', '東京', '日暮里', 5.8]), ...viaTabata],
      },
    });
    expect(result.stations[0]?.allowed).toBe(true);
    expect(result.explanation).toContainEqual(
      expect.objectContaining({
        articleRef: '旅客営業規則 第159条・第160条',
        status: 'WARNING',
      }),
    );
  });

  it('gives no answer without the distance and none for IC cards', () => {
    const route = legs(['west', 'T', '岡山', '広島', 161.7]);
    const unknown = route.map((leg) => ({ ...leg, operatingKm: null }));
    expect(stopover(unknown, [station('福山', 'west')])).toMatchObject({
      status: 'MISSING_DATA',
      stopoverAllowed: null,
      validityDays: null,
      stations: [],
    });
    expect(stopover(route, [], { request: { ticketType: 'ic_card' } }).status).toBe('UNSUPPORTED');
  });
});

/** The Tōkaidō Line from Atami to Nagoya and Maibara, with the stations next to each stop. */
const ATAMI_TO_NAGOYA = legs(
  ['central', 'T', '熱海', '三島', 16.1],
  ['central', 'T', '三島', '富士', 25.5],
  ['central', 'T', '富士', '静岡', 34],
  ['central', 'T', '静岡', '名古屋', 185.8],
);
const NAGOYA_TO_MAIBARA = legs(
  ['central', 'T', '名古屋', '岐阜', 30.3],
  ['central', 'T', '岐阜', '米原', 49.6],
);

function ride(from: string, to: string): ParallelRide {
  return { fromStationId: station(from, 'central'), toStationId: station(to, 'central') };
}

describe('the Shinkansen and its parallel line: research §5', () => {
  it('判 (16+1): a ticket by the conventional line may ride the Shinkansen Shizuoka–Nagoya', () => {
    const route = [...ATAMI_TO_NAGOYA, ...NAGOYA_TO_MAIBARA];
    expect(decideParallelRide([route], ride('静岡', '名古屋')).allowed).toBe(true);
  });

  it('判 (16+2): so may two tickets that meet at Shizuoka, an end of the listed sections', () => {
    const [first, second] = [ATAMI_TO_NAGOYA.slice(0, 3), ATAMI_TO_NAGOYA.slice(3)];
    expect(decideParallelRide([first, second], ride('三島', '名古屋')).allowed).toBe(true);
  });

  it('判 (16−1): two tickets that meet at Fuji may not ride it Mishima–Shizuoka', () => {
    const tickets = [ATAMI_TO_NAGOYA.slice(0, 2), ATAMI_TO_NAGOYA.slice(2)];
    const { allowed, step } = decideParallelRide(tickets, ride('三島', '静岡'));
    expect(allowed).toBe(false);
    expect(step).toMatchObject({ status: 'REJECTED', articleRef: '旅客営業規則 第16条の2' });
    // West of Shizuoka the meeting point does not matter.
    expect(decideParallelRide(tickets, ride('静岡', '名古屋')).allowed).toBe(true);
  });

  it('判 (16−2): two tickets that meet at Gifu may not ride it Nagoya–Maibara', () => {
    const tickets = [NAGOYA_TO_MAIBARA.slice(0, 1), NAGOYA_TO_MAIBARA.slice(1)];
    expect(decideParallelRide(tickets, ride('名古屋', '米原')).allowed).toBe(false);
    expect(decideParallelRide([NAGOYA_TO_MAIBARA], ride('名古屋', '米原')).allowed).toBe(true);
  });

  it('判 (16−3): Tokyo–Atami are two lines', () => {
    const route = legs(['east', 'T', '東京', '品川', 6.8], ['east', 'T', '品川', '熱海', 97.8]);
    const { allowed, step } = decideParallelRide([route], ride('東京', '熱海'));
    expect(allowed).toBe(false);
    expect(step.articleRef).toBe('旅客営業規則 第16条の3・第16条の4');
  });

  it('判: a ticket that leaves for another line inside a section may not ride it there', () => {
    // The Takayama Line starts at Gifu.
    const route = legs(
      ['central', 'T', '米原', '岐阜', 49.6],
      ['central', 'L', '岐阜', '高山', 136.4, 150],
    );
    const reached = [...route.slice(0, 1), ...legs(['central', 'T', '岐阜', '名古屋', 30.3])];
    expect(decideParallelRide([route], ride('米原', '岐阜羽島')).allowed).toBe(false);
    expect(decideParallelRide([reached], ride('米原', '名古屋')).allowed).toBe(true);
  });

  it('refuses a ride the tickets do not cover, and another way round', () => {
    expect(decideParallelRide([ATAMI_TO_NAGOYA], ride('静岡', '米原')).allowed).toBe(false);
    const byKosei = legs(
      ['west', 'T', '京都', '山科', 5.5],
      ['west', 'T', '山科', '近江塩津', 74.1],
      ['west', 'T', '近江塩津', '坂田', 30],
      ['west', 'T', '坂田', '米原', 2.4],
    );
    expect(
      decideParallelRide([byKosei], {
        fromStationId: station('京都', 'west'),
        toStationId: station('米原', 'west'),
      }).allowed,
    ).toBe(false);
  });
});

function split(
  route: readonly LongDistanceLeg[],
  cuts: readonly string[],
  company: Parameters<typeof station>[1],
  options: Parameters<typeof fareInput>[1] & { parallelRides?: readonly ParallelRide[] } = {},
) {
  const { parallelRides = [], ...rest } = options;
  const parts = splitRouteAt(
    route,
    cuts.map((name) => station(name, company)),
  );
  if (parts === null) {
    throw new Error('The test route has no such station.');
  }
  const result = quoteSplitTickets({ ...fareInput(route, rest), parts, parallelRides });
  assertSplitTicketResult(result);
  return result;
}

describe('split tickets: research §6', () => {
  const TOKYO_TO_NAGOYA = legs(
    ['central', 'S', '東京', '品川', 6.8],
    ['central', 'S', '品川', '静岡', 173.4],
    ['central', 'S', '静岡', '名古屋', 185.8],
  );
  // Nagoya lies in the accessibility section; both tickets end or start there from outside it.
  const distances = {
    calculationRoute: () => null,
    kmToFirstStationOutside: () => 'none' as const,
  };

  it('判 (S+1): Tokyo–Shizuoka and Shizuoka–Nagoya on the Shinkansen are valid', () => {
    const result = split(TOKYO_TO_NAGOYA, ['静岡'], 'central', { distances });
    expect(result.status).toBe('OK');
    expect(result.refusals).toEqual([]);
    const sum = result.parts.reduce((total, { quote }) => total + (quote.totalAmountYen ?? 0), 0);
    expect(result.totalAmountYen).toBe(sum);
    expect(result.savingYen).toBe((result.throughTicket.totalAmountYen ?? 0) - sum);
  });

  it('says what no article settles: the stop at the meeting point and the express ticket', () => {
    const { explanation } = split(TOKYO_TO_NAGOYA, ['静岡'], 'central', { distances });
    const open = explanation.filter(({ status }) => status === 'WARNING');
    expect(open.map(({ reason }) => reason).join(' ')).toMatch(/has to stop.*express charge/s);
  });

  it('判 (S+2): two tickets together may take the other line Akabane–Omiya', () => {
    const route = legs(
      ['east', 'T', '赤羽', '北赤羽', 1.5],
      ['east', 'T', '北赤羽', '戸田公園', 4.0],
      ['east', 'T', '戸田公園', '大宮', 12.5],
      ['east', 'T', '大宮', '宇都宮', 79.2],
    );
    const result = split(route, ['大宮'], 'east');
    expect(result.status).toBe('OK');
    expect(result.explanation).toContainEqual(
      expect.objectContaining({
        articleRef: '旅客営業規則 第157条・第158条',
        status: 'WARNING',
      }),
    );
  });

  it('判 (S−1): a gap between two tickets is not covered', () => {
    const route = ATAMI_TO_NAGOYA;
    const parts = [
      {
        originStationId: station('熱海', 'central'),
        destinationStationId: station('三島', 'central'),
        segmentIds: route.slice(0, 1).map(({ segmentId }) => segmentId),
      },
      {
        originStationId: station('富士', 'central'),
        destinationStationId: station('名古屋', 'central'),
        segmentIds: route.slice(2).map(({ segmentId }) => segmentId),
      },
    ];
    const result = quoteSplitTickets({ ...fareInput(route, { distances }), parts });
    assertSplitTicketResult(result);
    expect(result).toMatchObject({
      status: 'NOT_APPLICABLE',
      totalAmountYen: null,
      savingYen: null,
    });
    expect(result.refusals.map(({ code }) => code)).toEqual(
      expect.arrayContaining(['parts_not_contiguous', 'route_not_covered']),
    );
  });

  it('判 (S−2): tickets that meet at Fuji do not carry the Shinkansen Mishima–Shizuoka', () => {
    const forbidden = split(ATAMI_TO_NAGOYA, ['富士'], 'central', {
      distances,
      parallelRides: [ride('三島', '静岡')],
    });
    expect(forbidden.status).toBe('NOT_APPLICABLE');
    expect(forbidden.refusals.map(({ code }) => code)).toEqual(['forbidden_by_rule']);
    expect(split(ATAMI_TO_NAGOYA, ['富士'], 'central', { distances }).status).toBe('OK');
  });

  it('判 (S−3): tickets used together have no stopover on the alternative route', () => {
    const route = legs(
      ['east', 'T', '赤羽', '北赤羽', 1.5],
      ['east', 'T', '北赤羽', '戸田公園', 4.0],
      ['east', 'T', '戸田公園', '大宮', 12.5],
      ['east', 'T', '大宮', '新白河', 155.1],
    );
    const toda = [station('戸田公園', 'east')];
    const fromTokyo = {
      calculationRoute: () => [...legs(['east', 'T', '東京', '赤羽', 13.2]), ...route],
    };
    const alone = stopover(route, toda, { distances: fromTokyo });
    const together = stopover(route, toda, {
      distances: fromTokyo,
      isUsedWithOtherTickets: true,
    });
    expect([alone.status, together.status]).toEqual(['OK', 'OK']);
    expect(alone.stations[0]?.allowed).toBe(true);
    expect(together.stations[0]).toMatchObject({ allowed: false, refusal: 'other_rule' });
  });

  it('判 (S−4): two tickets of 80 km have no stopover although the journey is 160 km', () => {
    const route = legs(
      ['west', 'T', '岡山', '倉敷', 15.9],
      ['west', 'T', '倉敷', '三原', 64.1],
      ['west', 'T', '三原', '広島', 80],
    );
    expect(stopover(route, [station('倉敷', 'west')]).stations[0]?.allowed).toBe(true);
    const first = route.slice(0, 2);
    expect(stopover(first, [station('倉敷', 'west')]).stations[0]).toMatchObject({
      allowed: false,
      refusal: 'distance_too_short',
    });
  });

  it('keeps the total open when one ticket has no price', () => {
    const route = legs(['west', 'T', '岡山', '福山', 58.1], ['west', 'T', '福山', '広島', 103.6]);
    const unknown = route.map((leg, index) => (index === 1 ? { ...leg, operatingKm: null } : leg));
    const result = split(unknown, ['福山'], 'west');
    expect(result).toMatchObject({
      status: 'MISSING_DATA',
      totalAmountYen: null,
      savingYen: null,
    });
    expect(result.refusals).toEqual([
      expect.objectContaining({ code: 'part_not_priced', partIndex: 1 }),
    ]);
  });

  it('does not judge IC cards', () => {
    const route = legs(['west', 'T', '岡山', '福山', 58.1], ['west', 'T', '福山', '広島', 103.6]);
    const result = split(route, ['福山'], 'west', { request: { ticketType: 'ic_card' } });
    expect(result.status).toBe('UNSUPPORTED');
    expect(result.refusals.map(({ code }) => code)).toEqual(['ticket_type_not_supported']);
  });

  it('cuts a route only between its ends', () => {
    const route = legs(['west', 'T', '岡山', '福山', 58.1], ['west', 'T', '福山', '広島', 103.6]);
    expect(splitRouteAt(route, [station('福山', 'west')])).toHaveLength(2);
    expect(splitRouteAt(route, [station('三原', 'west')])).toBeNull();
    expect(splitRouteAt(route, [station('広島', 'west')])).toBeNull();
  });
});

/** A leg of a railway other than JR, between two IDs of the national catalogue. */
function otherLeg(operatorId: OtherRailwayFare['operatorId'], from: string, to: string) {
  return {
    segmentId: `sk:segment:test:other-${from}-${to}`,
    fromStationId: `sk:station:jp:ksj-${from}`,
    toStationId: `sk:station:jp:ksj-${to}`,
    railLineId: 'sk:line:test:other',
    operatorId,
    operatingKm: 10,
    isShinkansen: false,
    lineClass: 'trunk',
  } as const satisfies LongDistanceLeg;
}

describe('through tickets over other railways: research §7', () => {
  const { irIshikawa, igr, aoimori, ainokaze } = CONNECTING_RAILWAYS;
  const KANAZAWA_TO_TSUBATA = otherLeg(irIshikawa, '002093', '002011');
  const irFare: OtherRailwayFare = {
    operatorId: irIshikawa,
    amountYen: 280,
    dataNature: 'manual-verified',
    sourceIds: ['sk:source:test:ir-ishikawa'],
  };
  const FUKUI_TO_KANAZAWA = legs(['west', 'S', '福井', '金沢', 75.4]);
  const TSUBATA_TO_NANAO = legs(['west', 'L', '津幡', '七尾', 54.4, 59.8]);
  const toNanao = [...FUKUI_TO_KANAZAWA, KANAZAWA_TO_TSUBATA, ...TSUBATA_TO_NANAO];

  it('判 (X+1): adds up both JR sections and the fare of IR Ishikawa', () => {
    const quote = quoteThroughConnection({
      ...fareInput(toNanao, { distances: { calculationRoute: () => null } }),
      otherFares: [irFare],
    });
    // 75.4 + 59.8 converted km make 136 km.
    const joined = quoteLongDistanceFare(
      fareInput(legs(['west', 'S', '福井', '金沢', 75.4], ['west', 'T', '金沢', '敦賀', 59.8])),
    );
    expect(quote.status).toBe('OK');
    expect(quote.totalAmountYen).toBe((joined.totalAmountYen ?? 0) + 280);
    expect(quote.provenance.sourceIds).toContain('sk:source:test:ir-ishikawa');
    // Its own articles on validity and stopovers were not read.
    expect([quote.validityDays, quote.stopoverAllowed]).toEqual([null, null]);
  });

  it('判 (X+2): Morioka–Koma over IGR connects JR East with the Hanawa Line', () => {
    const route = [
      ...legs(['east', 'S', '仙台', '盛岡', 183.5]),
      otherLeg(igr, '000794', '000758'),
      ...legs(['east', 'L', '好摩', '大館', 106.9, 117.6]),
    ];
    const distances = { calculationRoute: () => null };
    const igrFare: OtherRailwayFare = { ...irFare, operatorId: igr, amountYen: 660 };
    const quote = quoteThroughConnection({
      ...fareInput(route, { distances }),
      otherFares: [igrFare],
    });
    expect(quote.status).toBe('OK');
    expect(quote.breakdown.at(-1)).toMatchObject({ operatorId: igr, amountYen: 660 });
  });

  it('判 (X−1): needs separate tickets where the tables list no connection', () => {
    // Kurikara–Takaoka alone, then on by JR: neither table has it.
    const route = [
      ...legs(['west', 'L', '七尾', '津幡', 54.4, 59.8]),
      otherLeg(ainokaze, '001987', '001871'),
      ...legs(['west', 'L', '高岡', '氷見', 16.5, 18.2]),
    ];
    const quote = quoteThroughConnection({ ...fareInput(route), otherFares: [] });
    expect(quote.totalAmountYen).toBeNull();
    expect(quote.status).not.toBe('OK');

    const toOminato = [
      ...legs(['central', 'T', '名古屋', '岐阜', 30.3]),
      otherLeg(aoimori, '000627', '000529'),
      ...legs(['east', 'T', '青森', '弘前', 37.4]),
    ];
    expect(quoteThroughConnection({ ...fareInput(toOminato), otherFares: [] }).status).toBe(
      'ERROR',
    );
  });

  it('判: Aoimori connects JR Central with the Ominato Line, but not with the Hachinohe Line', () => {
    const north = legs(['east', 'S', '仙台', '八戸', 280.1]);
    const ominato = [
      ...north,
      otherLeg(aoimori, '000627', '000524'),
      ...legs(['east', 'L', '野辺地', '大湊', 58.4, 64.2]),
    ];
    const hachinohe = [
      ...legs(['hokkaido', 'S', '新函館北斗', '新青森', 148.8]),
      ...legs(['east', 'T', '新青森', '青森', 3.9]),
      otherLeg(aoimori, '000529', '000627'),
      ...legs(['east', 'L', '八戸', '久慈', 64.9, 71.4]),
    ];
    const otherFares: OtherRailwayFare[] = [{ ...irFare, operatorId: aoimori, amountYen: 1200 }];
    const distances = { calculationRoute: () => null, kmToFirstStationOutside: () => null };
    const price = (route: readonly LongDistanceLeg[]) =>
      quoteThroughConnection({ ...fareInput(route, { distances }), otherFares });
    // Sendai lies in a zone whose central station is Sendai itself.
    expect(price(ominato).status).toBe('OK');
    expect(price(hachinohe).status).toBe('NOT_APPLICABLE');
  });

  it('判 (X−2): the km of the other railway never enter the JR fare', () => {
    const longer = toNanao.map((leg) =>
      leg.operatorId === irIshikawa ? { ...leg, operatingKm: 300 } : leg,
    );
    const total = (route: readonly LongDistanceLeg[]) =>
      quoteThroughConnection({ ...fareInput(route), otherFares: [irFare] }).totalAmountYen;
    expect(total(longer)).toBe(total(toNanao));
    expect(total(toNanao)).not.toBeNull();
  });

  it('has no total while the other fare is unknown, and marks sample amounts', () => {
    const price = (fare: OtherRailwayFare[]) =>
      quoteThroughConnection({ ...fareInput(toNanao), otherFares: fare });
    for (const fares of [[], [{ ...irFare, amountYen: null }]]) {
      expect(price(fares)).toMatchObject({ status: 'MISSING_DATA', totalAmountYen: null });
    }
    expect(price([{ ...irFare, dataNature: 'synthetic' }])).toMatchObject({
      status: 'OK',
      isSyntheticTariff: true,
    });
  });
});
