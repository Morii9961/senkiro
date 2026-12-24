import type {
  ItineraryFareRequest,
  ItineraryFareRide,
  PassTripRequest,
  ServiceFareProducts,
  SkId,
} from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { FareRuleGraph, TrackGraphIndex } from '@senkiro/domain-core';
import { describe, expect, it } from 'vitest';
import {
  calculateFareQuote,
  calculateItineraryFare,
  createFareEngineContext,
} from '../src/index.ts';
import { createKansaiFarePacks } from '../src/packs/kansai/index.ts';
import { createKantoJrRulePack } from '../src/packs/kanto-jr/index.ts';
import {
  comparePassTrip,
  PASS_DEFINITIONS,
  type PassDefinition,
  quoteSectionsWith,
  ticketFromQuote,
  ticketsFromItineraryFare,
} from '../src/passes/index.ts';
import { dataset as kantoDataset } from './fixtures/atlas.ts';
import {
  buildTrip,
  compare,
  type JourneySpec,
  on,
  option,
  type RideSpec,
  ride,
  statuses,
  type TripSpec,
} from './fixtures/pass-trip.ts';

const YES = 'covered';
const NO = 'not_covered';
const EXTRA = 'supplement_required';
const OPEN = 'unverified';

const LITE = 'kansai-railway-pass-lite-2';
const ECO = 'osaka-metro-enjoy-eco-card';
const JRP = 'japan-rail-pass-ordinary-7';
const WIDE = 'kansai-wide-area-pass-5';
const SEISHUN = 'seishun-18-ticket-5';

// ---------------------------------------------------------------------------
// Real fares of the Kansai pack
// ---------------------------------------------------------------------------

const kansai = new TrackGraphIndex(kansaiTrackGraph);
const kansaiEngine = createFareEngineContext(kansai, createKansaiFarePacks(kansai));
const ordinary: ServiceFareProducts = { required: [], optional: [], unsupportedRequired: [] };
const calculate = (request: ItineraryFareRequest) =>
  calculateItineraryFare(request, {
    ...kansaiEngine,
    serviceFareProducts: new Map([['sk:service:kansai:ordinary', ordinary]]),
  });

function kansaiRide(
  from: string,
  to: string,
  options: Partial<ItineraryFareRide> = {},
): ItineraryFareRide {
  const [start, end] = [from, to].map((slug): SkId<'station'> => `sk:station:kansai:${slug}`) as [
    SkId<'station'>,
    SkId<'station'>,
  ];
  const operators = [start, end].map((id) => kansai.getStation(id)?.operatorId);
  const steps = kansai.findShortestTrackPath(start, end, {
    operatorFilter: (id) => operators.includes(id),
  });
  const path = steps && kansai.resolveSteps(steps, start);
  if (!path?.segmentIds.length) {
    throw new Error(`No path: ${from} → ${to}`);
  }
  return {
    legId: 'r0',
    boardStationId: start,
    alightStationId: end,
    segmentIds: path.segmentIds,
    operatorIds: path.operatorsInvolved,
    railLineIds: [...new Set(path.legs.map(({ railLineId }) => railLineId))],
    servicePatternId: 'sk:service:kansai:ordinary',
    serviceCategory: '普通',
    surcharges: [],
    throughServiceId: null,
    ...options,
  };
}

function kansaiTrip(
  pass: string,
  days: Record<string, ItineraryFareRide[]>,
  purchase: PassTripRequest['purchase'] = { date: '2026-12-22', channel: null },
) {
  const itineraries = Object.entries(days).map(([travelDate, rides], index) => ({
    itineraryId: `j${index}`,
    travelDate,
    ticketType: 'ordinary_paper' as const,
    rides: rides.map((entry, rideIndex) => ({ ...entry, legId: `r${rideIndex}` })),
  }));
  const comparison = comparePassTrip(
    {
      traveller: { category: 'adult', statements: {} },
      purchase,
      journeys: itineraries.map((itinerary) => ({
        journeyId: itinerary.itineraryId,
        departureTime: '10:00',
        itinerary,
      })),
      passIds: [`sk:pass:jp:${pass}`],
    },
    {
      getSegment: (id) => kansai.getSegment(id),
      tickets: itineraries.flatMap((itinerary) =>
        ticketsFromItineraryFare(itinerary.itineraryId, calculate(itinerary)),
      ),
      quoteSection: quoteSectionsWith(calculate),
    },
  );
  const [first] = comparison.options;
  if (first === undefined) {
    throw new Error('no option');
  }
  return { comparison, option: first };
}

describe('comparison with the fares of the Kansai pack', () => {
  const toKobe = kansaiRide('hankyu-osaka-umeda', 'hankyu-kobe-sannomiya');
  const toKyoto = kansaiRide('hankyu-osaka-umeda', 'hankyu-kyoto-kawaramachi');
  const byJr = kansaiRide('jr-west-osaka', 'jr-west-kyoto');

  it('compares two days on private railways with the two-day pass', () => {
    const { comparison, option: lite } = kansaiTrip(LITE, {
      '2026-12-23': [toKobe],
      '2026-12-24': [toKyoto],
    });
    const single = [toKobe, toKyoto].reduce(
      (sum, entry) =>
        sum +
        (calculate({
          itineraryId: 'x',
          travelDate: '2026-12-23',
          ticketType: 'ordinary_paper',
          rides: [entry],
        }).totalAmountYen ?? Number.NaN),
      0,
    );
    expect(single).toBeGreaterThan(500);
    expect(comparison.singleTickets.totalAmountYen).toBe(single);
    expect(lite.cost.totalAmountYen).toBe(5200);
    expect(lite.savingYen).toBe(single - 5200);
    expect(lite.usedDates).toEqual(['2026-12-23', '2026-12-24']);
    expect(lite.sections.map(({ status }) => status)).toEqual([YES, YES]);
    expect(lite.eligibility.eligible).toBe('unverified');
  });

  it('adds the ordinary fare of a JR ride that the pass leaves out', () => {
    const { option: lite } = kansaiTrip(LITE, { '2026-12-23': [toKobe], '2026-12-24': [byJr] });
    expect(lite.sections.map(({ status }) => status)).toEqual([YES, NO]);
    expect(lite.cost.totalAmountYen).toBe(5200 + 580);
    expect(lite.eligibility.uncoveredSegmentIds).toEqual(byJr.segmentIds);
  });

  it('does not keep a transfer discount for the part that the pass leaves out', () => {
    const through = kansaiRide('hankyu-ksj-006931', 'osaka-metro-ksj-007061', {
      throughServiceId: 'sk:through:kansai:hankyu-kyoto-senri-osaka-metro-sakaisuji',
    });
    const { comparison, option: eco } = kansaiTrip(ECO, { '2026-12-23': [through] });
    expect(comparison.singleTickets.totalAmountYen).toBe(160 + 180);
    expect(eco.sections.map(({ status }) => status)).toEqual([NO, YES]);
    const [hankyu] = eco.cost.items.filter(({ kind }) => kind === 'separate_fare');
    expect(hankyu?.amountYen).toBe(170);
    expect(eco.cost.totalAmountYen).toBe(820 + 170);
  });
});

describe('sample fares of the Kanto pack', () => {
  it('shows the coverage but never a saving', () => {
    const graph = new TrackGraphIndex(kantoDataset);
    const engine = createFareEngineContext(graph, [
      createKantoJrRulePack({ trackGraph: graph, fareRuleGraph: new FareRuleGraph(graph) }),
    ]);
    const [from, to] = [
      'sk:station:kanto:jr-east-tokyo',
      'sk:station:kanto:jr-east-shinjuku',
    ] as const;
    const quote = calculateFareQuote(
      {
        originStationId: from,
        destinationStationId: to,
        travelDate: '2026-12-23',
        ticketType: 'ordinary_paper',
      },
      engine,
    );
    const path = quote.actualPath;
    if (quote.status !== 'OK' || !path) {
      throw new Error(quote.statusReason ?? 'no fare');
    }
    const comparison = comparePassTrip(
      {
        traveller: { category: 'adult', statements: {} },
        purchase: { date: '2026-12-23', channel: 'official_online' },
        journeys: [
          {
            journeyId: 'j0',
            departureTime: '10:00',
            itinerary: {
              itineraryId: 'j0',
              travelDate: '2026-12-23',
              ticketType: 'ordinary_paper',
              rides: [
                {
                  legId: 'r0',
                  boardStationId: from,
                  alightStationId: to,
                  segmentIds: path.segmentIds,
                  operatorIds: path.operatorsInvolved,
                  railLineIds: path.legs.map(({ railLineId }) => railLineId),
                  servicePatternId: 'sk:service:kanto:any',
                  serviceCategory: '快速',
                  surcharges: [],
                  throughServiceId: null,
                },
              ],
            },
          },
        ],
        passIds: ['sk:pass:jp:japan-rail-pass-ordinary-7'],
      },
      {
        getSegment: (id) => graph.getSegment(id),
        tickets: [ticketFromQuote([{ journeyId: 'j0', legId: 'r0' }], quote)],
      },
    );
    const [jrp] = comparison.options;
    expect(quote.isSyntheticTariff).toBe(true);
    expect(jrp?.sections.map(({ status }) => status)).toEqual([YES]);
    expect(comparison.singleTickets.totalAmountYen).toBeNull();
    expect(comparison.singleTickets.items[0]?.unknownReason).toContain('sample');
    expect(jrp?.savingYen).toBeNull();
    expect(comparison.disclaimers.join(' ')).toContain('samples');
  });
});

// ---------------------------------------------------------------------------
// Days and hours
// ---------------------------------------------------------------------------

const HANKYU = ride('特急', '阪急 神戸線 大阪梅田 神戸三宮', 330);
const METRO = ride('普通', '東京地下鉄 銀座線 浅草 渋谷', 260);
const HIKARI: RideSpec = {
  train: 'ひかり',
  over: ['海 東海道新幹線 東京 新大阪'],
  fare: 8910,
  charges: { limited_express_reserved: 4960 },
};
const at = (date: string, time: string, ...rides: RideSpec[]): JourneySpec => ({
  date,
  time,
  rides,
});

describe('days and hours of validity', () => {
  /** The statuses of a last ride that follows one on the first day. */
  const last = (
    pass: string,
    first: JourneySpec,
    then: JourneySpec,
    more: Partial<TripSpec> = {},
  ) => statuses({ pass, journeys: [first, then], ...more }).at(-1);

  it('LITE: a day ends at 3:00, and the days are consecutive', () => {
    const first = at('2026-12-23', '10:00', HANKYU);
    // Second day is 2026-12-24 from 3:00 to 26:59.
    const two = (date: string, time: string) =>
      statuses({
        pass: LITE,
        journeys: [first, at('2026-12-24', '10:00', HANKYU), at(date, time, HANKYU)],
      });
    expect(two('2026-12-24', '26:59')).toEqual([YES, YES, YES]);
    expect(two('2026-12-25', '02:59')).toEqual([YES, YES, YES]);
    expect(two('2026-12-24', '27:00').filter((status) => status === YES)).toHaveLength(2);
    expect(two('2026-12-25', '03:00').filter((status) => status === YES)).toHaveLength(2);
    // The second day cannot be saved for later.
    const gap = statuses({ pass: LITE, journeys: [first, at('2026-12-25', '10:00', HANKYU)] });
    expect(gap.filter((status) => status === YES)).toHaveLength(1);
  });

  it('LITE: before 3:00 belongs to the day before', () => {
    const early = option({
      pass: LITE,
      journeys: [at('2026-12-23', '02:30', HANKYU), at('2026-12-24', '10:00', HANKYU)],
      buy: '2026-12-20',
    });
    // 2:30 is still 22 December: three days, of which the pass covers two.
    expect(early.usedDates).toHaveLength(1);
  });

  it('JR West passes end at midnight of the last day', () => {
    const first = on('2026-12-20', ride('特急', '西 紀勢線 和歌山 白浜', 1980));
    const local = ride('普通', '西 東海道線 京都 大阪', 580);
    const days = ['2026-12-21', '2026-12-22', '2026-12-23'].map((date) => on(date, local));
    const until = (time: string) =>
      statuses({
        pass: WIDE,
        journeys: [first, ...days, at('2026-12-24', '10:00', local), at('2026-12-24', time, local)],
      }).at(-1);
    expect(until('23:59')).toBe(YES);
    expect(until('24:00')).toBe(NO);
  });

  it('a change of trains after midnight of the last day is not taken for granted', () => {
    const local = ride('普通', '西 東海道線 京都 大阪', 580);
    const back = ride('普通', '西 東海道線 大阪 京都', 580);
    const days = ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'].map((date) =>
      on(date, local),
    );
    const end = (time: string) =>
      statuses({ pass: WIDE, journeys: [...days, at('2026-12-24', time, local, back)] }).slice(-2);
    expect(end('20:59')).toEqual([YES, YES]);
    expect(end('23:30')).toEqual([YES, OPEN]);
  });

  it('JAPAN RAIL PASS: after midnight of the last day is not settled', () => {
    const week = Array.from({ length: 7 }, (_, index) => on(`2026-12-${10 + index}`, HIKARI));
    const night = (time: string) =>
      statuses({
        pass: JRP,
        journeys: [...week, at('2026-12-16', time, ride('普通', '東 山手線 新宿 渋谷', 170))],
      }).at(-1);
    expect(night('23:59')).toBe(YES);
    expect(night('24:00')).toBe(OPEN);
    // One night earlier both readings lie inside the pass.
    expect(last(JRP, on('2026-12-10', HIKARI), at('2026-12-11', '24:30', HIKARI))).toBe(YES);
  });

  it('Tokyo Subway Ticket: hours from the first gate, not calendar days', () => {
    const day = (pass: string, date: string, time: string) =>
      last(pass, at('2026-12-23', '15:00', METRO), at(date, time, METRO));
    expect(day('tokyo-subway-ticket-24h', '2026-12-24', '14:00')).toBe(YES);
    expect(day('tokyo-subway-ticket-24h', '2026-12-24', '14:59')).toBe(YES);
    expect(day('tokyo-subway-ticket-48h', '2026-12-25', '14:59')).toBe(YES);
    expect(day('tokyo-subway-ticket-72h', '2026-12-26', '14:59')).toBe(YES);
    // From the minute on which the hours are over, one of the two rides is not covered.
    const both = (date: string, time: string) =>
      statuses({
        pass: 'tokyo-subway-ticket-24h',
        journeys: [at('2026-12-23', '15:00', METRO), at(date, time, METRO)],
      }).sort();
    expect(both('2026-12-24', '15:00')).toEqual([YES, NO]);
    expect(both('2026-12-24', '16:00')).toEqual([YES, NO]);
  });

  it('Tokyo Subway Ticket: a missing time leaves the next day open', () => {
    const { sections, savingYen } = option({
      pass: 'tokyo-subway-ticket-24h',
      journeys: [on('2026-12-23', METRO), on('2026-12-24', METRO)],
    });
    expect(sections.map(({ status }) => status)).toEqual([YES, OPEN]);
    expect(savingYen).toBeNull();
  });

  it('Enjoy Eco Card: one printed date', () => {
    const metro = ride('普通', '大阪市高速 御堂筋線 梅田 難波', 240);
    const days = statuses({
      pass: ECO,
      journeys: [on('2026-12-22', metro), on('2026-12-23', metro)],
    });
    expect(days.sort()).toEqual([YES, NO]);
    expect(statuses({ pass: ECO, journeys: [at('2026-12-22', '23:59', metro)] })).toEqual([YES]);
  });

  it('Seishun 18: until the last train of the last day, inside one season', () => {
    const local = ride('普通', '東 東海道線 東京 熱海', 1980);
    const days = ['2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10'].map((date) =>
      on(date, local),
    );
    const end = (journey: JourneySpec) =>
      statuses({ pass: SEISHUN, buy: '2027-01-05', journeys: [...days, journey] }).at(-1);
    expect(end(on('2027-01-11', local))).toBe(YES);
    expect(end(at('2027-01-11', '24:20', local))).toBe(YES);
    expect(end(on('2027-01-12', local))).toBe(NO);
  });

  it('Seishun 18: the five days must fit into the season', () => {
    const local = ride('普通', '東 東海道線 東京 熱海', 1980);
    const late = option({ pass: SEISHUN, buy: '2027-01-07', journeys: [on('2027-01-11', local)] });
    // It has to be started by 7 January, which still covers the 11th.
    expect(late.sections[0]?.status).toBe(YES);
    expect(late.cost.items[0]?.explanation.map(({ details }) => details)).toContain(
      'First day of use: 2027-01-07',
    );
    const tooLate = option({
      pass: SEISHUN,
      buy: '2027-01-07',
      journeys: [on('2027-01-12', local)],
    });
    expect(tooLate.sections[0]?.status).toBe(NO);
    expect(tooLate.usedDates).toEqual([]);
  });

  it('uses the days that save most', () => {
    const cheap = ride('普通', '阪急 神戸線 大阪梅田 十三', 170);
    const { usedDates } = option({
      pass: LITE,
      journeys: [on('2026-12-20', cheap), on('2026-12-23', HANKYU), on('2026-12-24', HANKYU)],
    });
    expect(usedDates).toEqual(['2026-12-23', '2026-12-24']);
  });

  it('picks single days freely for a pass that allows it', () => {
    const [seishun] = PASS_DEFINITIONS.filter(({ product }) => product.id.endsWith(SEISHUN));
    if (seishun === undefined) {
      throw new Error('missing');
    }
    const free: PassDefinition = {
      ...seishun,
      product: {
        ...seishun.product,
        id: 'sk:pass:jp:test-free-days',
        validity: { kind: 'flexible_days', days: 2 },
        validityDays: 2,
      },
    };
    const trip = (fares: number[]) =>
      option({
        pass: 'test-free-days',
        passes: [free],
        buy: '2026-12-11',
        journeys: fares.map((fare, index) =>
          on(`2026-12-${12 + 3 * index}`, ride('普通', '東 東海道線 東京 熱海', fare)),
        ),
      });
    const best = trip([2000, 500, 3000]);
    expect(best.usedDates).toEqual(['2026-12-12', '2026-12-18']);
    expect(best.cost.totalAmountYen).toBe(12050 + 500);
  });
});

// ---------------------------------------------------------------------------
// Prices
// ---------------------------------------------------------------------------

describe('price of the pass', () => {
  const priceOf = (spec: Omit<TripSpec, 'journeys'> & { day?: string; rides?: RideSpec[] }) => {
    const { day = '2026-12-23', rides = [HIKARI], ...rest } = spec;
    return option({ ...rest, journeys: [on(day, ...rides)] }).cost.items[0]?.amountYen;
  };

  it('depends on the sales channel', () => {
    expect(priceOf({ pass: JRP, channel: 'official_online' })).toBe(50000);
    expect(priceOf({ pass: JRP, channel: 'overseas_agent' })).toBe(53000);
    expect(priceOf({ pass: JRP, channel: null })).toBeNull();
    expect(priceOf({ pass: JRP, channel: 'domestic_counter' })).toBeNull();
    expect(priceOf({ pass: WIDE, channel: null })).toBe(12000);
  });

  it('depends on the purchase date, not the travel date', () => {
    const arch = (buy: string) =>
      priceOf({ pass: 'hokuriku-arch-pass-7', buy, day: '2026-03-20', channel: 'overseas_agent' });
    expect(arch('2026-03-13')).toBe(30000);
    expect(arch('2026-03-14')).toBe(35000);
    const subway = (buy: string) =>
      priceOf({ pass: 'tokyo-subway-ticket-24h', buy, day: '2026-03-20' });
    expect(subway('2026-03-13')).toBe(800);
    expect(subway('2026-03-14')).toBe(1000);
    const agent = (buy: string) =>
      priceOf({ pass: JRP, buy, day: '2026-10-05', channel: 'overseas_agent' });
    expect(agent('2026-09-30')).toBeNull();
    expect(agent('2026-10-01')).toBe(53000);
  });

  it('depends on the day of use for the Enjoy Eco Card', () => {
    const eco = (day: string, category: 'adult' | 'child' = 'adult') =>
      priceOf({ pass: ECO, day, buy: '2026-07-01', category });
    expect(eco('2026-12-23')).toBe(820);
    expect(eco('2026-12-26')).toBe(620);
    expect(eco('2026-11-23')).toBe(620);
    expect(eco('2026-12-23', 'child')).toBe(310);
    // Around New Year the operator may change the days.
    expect(eco('2026-12-30')).toBeNull();
    expect(eco('2027-01-01')).toBe(620);
    expect(eco('2028-05-02')).toBeNull();
  });

  it('leaves unpublished child prices unknown', () => {
    const { cost, savingYen } = option({
      pass: LITE,
      category: 'child',
      journeys: [on('2026-12-23', HANKYU)],
    });
    expect(cost.items[0]?.amountYen).toBeNull();
    expect(cost.totalAmountYen).toBeNull();
    expect(savingYen).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Eligibility
// ---------------------------------------------------------------------------

describe('eligibility', () => {
  const eligible = (spec: Partial<TripSpec> & { pass: string }) =>
    option({ journeys: [on('2026-12-23', HIKARI)], channel: 'official_online', ...spec })
      .eligibility.eligible;

  it('needs both a foreign passport and the status of a temporary visitor', () => {
    expect(eligible({ pass: JRP })).toBe(true);
    expect(eligible({ pass: JRP, statements: { foreign_passport: true } })).toBe('unverified');
    expect(
      eligible({
        pass: JRP,
        statements: {
          foreign_passport: true,
          short_term_visitor: false,
          japanese_resident_abroad: false,
        },
      }),
    ).toBe(false);
    expect(
      eligible({ pass: WIDE, statements: { foreign_passport: false, short_term_visitor: true } }),
    ).toBe(false);
  });

  it('sells to Japanese residents abroad only through agencies overseas', () => {
    const statements = {
      japanese_resident_abroad: true,
      foreign_passport: false,
      short_term_visitor: false,
    };
    expect(eligible({ pass: JRP, statements, channel: 'overseas_agent' })).toBe(true);
    expect(eligible({ pass: JRP, statements, channel: 'official_online' })).toBe(false);
    expect(eligible({ pass: JRP, statements, channel: null })).toBe('unverified');
    // The passes of JR West have no such exception.
    expect(eligible({ pass: WIDE, statements, channel: 'overseas_agent' })).toBe(false);
  });

  it('gives no saving to a traveller who may not buy the pass', () => {
    const spec: TripSpec = {
      pass: JRP,
      channel: 'official_online',
      statements: {
        foreign_passport: false,
        short_term_visitor: false,
        japanese_resident_abroad: false,
      },
      journeys: [on('2026-12-23', HIKARI)],
    };
    const refused = option(spec);
    expect(refused.cost.totalAmountYen).toBe(50000);
    expect(refused.savingYen).toBeNull();
  });

  it('is open to everyone, or unknown, where the operator says so', () => {
    const local = ride('普通', '東 東海道線 東京 熱海', 1980);
    expect(eligible({ pass: SEISHUN, statements: {}, journeys: [on('2026-12-23', local)] })).toBe(
      true,
    );
    expect(eligible({ pass: ECO, statements: {} })).toBe(true);
    expect(eligible({ pass: LITE, statements: {} })).toBe('unverified');
    expect(eligible({ pass: 'tokyo-subway-ticket-24h', statements: {} })).toBe('unverified');
    expect(eligible({ pass: 'tokyo-subway-ticket-24h', statements: { other: true } })).toBe(true);
  });

  it('respects the sales period and how early a pass is sold', () => {
    const local = ride('普通', '東 東海道線 東京 熱海', 1980);
    const seishun = (buy: string, day: string) =>
      option({ pass: SEISHUN, buy, journeys: [on(day, local)] }).eligibility;
    expect(seishun('2026-11-26', '2026-12-11').eligible).toBe(false);
    expect(seishun('2026-11-27', '2026-12-11').eligible).toBe(true);
    // Sold from one month before the first day.
    expect(seishun('2026-11-27', '2027-01-08').eligible).toBe(false);
    expect(seishun('2027-01-08', '2027-01-11').eligible).toBe(false);
    const wide = (buy: string) =>
      option({ pass: WIDE, buy, channel: 'official_online', journeys: [on('2026-12-23', HIKARI)] })
        .eligibility.eligible;
    // Started one month after the purchase at the latest, five days reach 23 December or not.
    expect(wide('2026-11-18')).toBe(false);
    expect(wide('2026-11-19')).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Unknown amounts
// ---------------------------------------------------------------------------

describe('unknown amounts', () => {
  it('make the total and the saving null', () => {
    const { singleTickets, options } = compare({
      pass: JRP,
      channel: 'official_online',
      journeys: [on('2026-12-23', HIKARI, ride('普通', '東 山手線 新宿 渋谷'))],
    });
    expect(singleTickets.totalAmountYen).toBeNull();
    expect(options[0]?.cost.totalAmountYen).toBe(50000);
    expect(options[0]?.savingYen).toBeNull();
  });

  it('include a missing express ticket', () => {
    const { singleTickets } = compare({
      pass: JRP,
      journeys: [on('2026-12-23', ride('ひかり', '海 東海道新幹線 東京 新大阪', 8910))],
    });
    expect(singleTickets.totalAmountYen).toBeNull();
    expect(singleTickets.items[0]?.unknownReason).toContain('express ticket');
  });

  it('include the fare for a part of a ride, unless it can be quoted', () => {
    const spec: TripSpec = {
      pass: JRP,
      channel: 'official_online',
      journeys: [
        on('2026-12-23', {
          train: '特急はしだて',
          over: ['西 山陰線 京都 福知山', 'WILLER 宮福線 福知山 宮津'],
          fare: 2310,
          charges: { limited_express_reserved: 1000 },
        }),
      ],
    };
    const open = option(spec);
    expect(open.sections.map(({ status }) => status)).toEqual([YES, NO]);
    expect(open.cost.totalAmountYen).toBeNull();
    const quoted = option({
      ...spec,
      quoteSection: ({ rides }) => {
        expect(rides).toHaveLength(1);
        expect(rides[0]?.segmentIds).toHaveLength(1);
        expect(rides[0]?.boardStationId).not.toBe(rides[0]?.alightStationId);
        return { amountYen: 1300, unknownReason: null, isSample: false, explanation: [] };
      },
    });
    expect(quoted.cost.totalAmountYen).toBe(50000 + 1300);
    const sample = option({
      ...spec,
      quoteSection: () => ({
        amountYen: 1300,
        unknownReason: null,
        isSample: true,
        explanation: [],
      }),
    });
    expect(sample.cost.totalAmountYen).toBeNull();
  });

  it('include fares of another traveller category', () => {
    const [request, context] = buildTrip({
      pass: ECO,
      category: 'child',
      journeys: [on('2026-12-23', HIKARI)],
    });
    const adultTickets = context.tickets.map((ticket) => ({
      ...ticket,
      travellerCategory: 'adult' as const,
    }));
    expect(
      comparePassTrip(request, { ...context, tickets: adultTickets }).singleTickets.totalAmountYen,
    ).toBeNull();
  });

  it('rejects a pass that is not in the catalogue', () => {
    expect(() => compare({ pass: 'no-such-pass', journeys: [on('2026-12-23', HIKARI)] })).toThrow(
      RangeError,
    );
  });
});

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------

/** A small reproducible generator; the tests must not depend on chance. */
function generator(seed: number) {
  let state = seed;
  return (below: number) => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    return (state >>> 8) % below;
  };
}

const POOL: ((fare: number) => RideSpec)[] = [
  (fare) => ride('特急', '阪急 神戸線 大阪梅田 神戸三宮', fare),
  (fare) => ride('普通', '大阪市高速 御堂筋線 梅田 難波', fare),
  (fare) => ride('普通', '東京地下鉄 銀座線 浅草 渋谷', fare),
  (fare) => ride('新快速', '西 東海道線 京都 大阪', fare),
  (fare) => ride('普通', '東 東海道線 東京 熱海', fare),
  (fare) => ride('普通', '京都市 烏丸線 京都 四条', fare),
  (fare) => ({ ...HIKARI, fare }),
  (fare) => ({ ...HIKARI, train: 'のぞみ', fare }),
  (fare) => ({
    train: '特急ひのとり',
    over: ['近畿日本 奈良線 布施 近鉄奈良'],
    fare,
    charges: { hinotori_regular: 900 },
  }),
];
const ALL_PASSES = PASS_DEFINITIONS.map(({ product }) => product.id.replace('sk:pass:jp:', ''));

function randomTrip(seed: number): JourneySpec[] {
  const next = generator(seed);
  return Array.from({ length: 1 + next(5) }, (_, index) => ({
    date: `2026-12-${String(12 + index * (1 + next(2))).padStart(2, '0')}`,
    time: `${String(6 + next(14)).padStart(2, '0')}:00`,
    rides: Array.from({ length: 1 + next(3) }, () => {
      const make = POOL[next(POOL.length)] as (fare: number) => RideSpec;
      return make(150 + 10 * next(300));
    }),
  })).sort((a, b) => a.date.localeCompare(b.date));
}

const SEEDS = Array.from({ length: 60 }, (_, index) => index + 1);
const tripOf = (journeys: JourneySpec[]): TripSpec => ({
  pass: ALL_PASSES,
  journeys,
  buy: '2026-12-01',
  channel: 'official_online',
  statements: { short_term_visitor: true, foreign_passport: true, other: true },
});

describe('properties', { timeout: 60_000 }, () => {
  it('pays for every ride exactly once and adds up', () => {
    let known = 0;
    for (const seed of SEEDS) {
      const journeys = randomTrip(seed);
      const { singleTickets, options } = compare(tripOf(journeys));
      const sum = journeys
        .flatMap(({ rides }) => rides)
        .reduce(
          (total, { fare = 0, charges = {} }) =>
            total + fare + Object.values(charges).reduce<number>((a, b) => a + (b ?? 0), 0),
          0,
        );
      expect(singleTickets.totalAmountYen).toBe(sum);
      for (const { cost, savingYen, eligibility } of options) {
        const amounts = cost.items.map(({ amountYen }) => amountYen);
        if (amounts.includes(null)) {
          expect(cost.totalAmountYen).toBeNull();
          expect(savingYen).toBeNull();
        } else {
          known += 1;
          const total = amounts.reduce<number>((a, b) => a + (b ?? 0), 0);
          expect(cost.totalAmountYen).toBe(total);
          expect(savingYen).toBe(eligibility.eligible === false ? null : sum - total);
        }
      }
    }
    expect(known).toBeGreaterThan(300);
  });

  it('never gets cheaper through a supplement', () => {
    for (const seed of SEEDS) {
      const journeys = randomTrip(seed);
      for (const { cost } of compare(tripOf(journeys)).options) {
        const supplements = cost.items.filter(({ kind }) => kind === 'supplement');
        expect(supplements.every(({ amountYen }) => amountYen === null || amountYen > 0)).toBe(
          true,
        );
      }
      // のぞみ instead of ひかり, everything else equal: never cheaper with any pass.
      const swap = (from: string, to: string) =>
        journeys.map((journey) => ({
          ...journey,
          rides: journey.rides.map((entry) =>
            entry.train === from ? { ...entry, train: to } : entry,
          ),
        }));
      const plain = compare(tripOf(swap('のぞみ', 'ひかり'))).options;
      const extra = compare(tripOf(swap('ひかり', 'のぞみ'))).options;
      for (const [index, { cost }] of plain.entries()) {
        const more = extra[index]?.cost.totalAmountYen;
        if (cost.totalAmountYen !== null && more != null) {
          expect(more).toBeGreaterThanOrEqual(cost.totalAmountYen);
        }
      }
    }
  });

  it('never loses advantage through one more covered ride', () => {
    let compared = 0;
    for (const seed of SEEDS) {
      const journeys = randomTrip(seed);
      const before = compare(tripOf(journeys)).options;
      for (const make of POOL) {
        const [first, ...rest] = journeys;
        if (first === undefined) {
          throw new Error('empty trip');
        }
        const longer = [{ ...first, rides: [...first.rides, make(400)] }, ...rest];
        const after = compare(tripOf(longer)).options;
        for (const [index, option_] of after.entries()) {
          const added = option_.sections.filter(
            ({ legId, journeyId }) => journeyId === 'j0' && legId === `r${first.rides.length}`,
          );
          const saving = before[index]?.savingYen;
          if (
            saving != null &&
            option_.savingYen !== null &&
            added.every(({ status }) => status === YES)
          ) {
            compared += 1;
            expect(option_.savingYen).toBeGreaterThanOrEqual(saving);
          }
        }
      }
    }
    expect(compared).toBeGreaterThan(500);
    // About 2 s alone, but more than the default 5 s while the whole repository is tested.
  });

  it('turns every total with an unknown fare into null', () => {
    for (const seed of SEEDS) {
      const journeys = randomTrip(seed).map((journey, index) => ({
        ...journey,
        rides: journey.rides.map((entry, rideIndex): RideSpec => {
          const { fare: _, ...unknown } = entry;
          return index === 0 && rideIndex === 0 ? unknown : entry;
        }),
      }));
      const { singleTickets, options } = compare(tripOf(journeys));
      expect(singleTickets.totalAmountYen).toBeNull();
      expect(options.every(({ savingYen }) => savingYen === null)).toBe(true);
      for (const { cost, sections } of options) {
        if (sections[0]?.status === NO) {
          expect(cost.totalAmountYen).toBeNull();
        }
      }
    }
  });

  it('needs the ticket for Nozomi only where the pass asks for it', () => {
    const nozomi = (pass: string) =>
      statuses({
        pass,
        journeys: [on('2026-12-23', ride('のぞみ', '西 山陽新幹線 新大阪 岡山', 3080))],
      });
    expect(nozomi(JRP)).toEqual([EXTRA]);
    expect(nozomi(WIDE)).toEqual([YES]);
    expect(nozomi('sanyo-sanin-area-pass-7')).toEqual([YES]);
    expect(nozomi('hokuriku-arch-pass-7')).toEqual([NO]);
  });
});
