import {
  assertHonestItineraryFare,
  type ItineraryFareRequest,
  type ItineraryFareRide,
  type ServiceFareProducts,
  type SkId,
} from '@senkiro/contracts';
import { TrackGraphIndex } from '@senkiro/domain-core';
import { describe, expect, it } from 'vitest';
import { kansaiTrackGraph } from '../../data-kansai/src/kansai/index.ts';
import { kansaiRouteNetwork } from '../../data-kansai/src/route.ts';
import { calculateItineraryFare, createFareEngineContext } from '../src/index.ts';
import {
  createKansaiFarePacks,
  createKansaiItineraryFareContext,
  kansaiFareProductsForDate,
} from '../src/packs/kansai/index.ts';

const graph = new TrackGraphIndex(kansaiTrackGraph);
const context = createFareEngineContext(graph, createKansaiFarePacks(graph));
const station = (slug: string): SkId<'station'> => `sk:station:kansai:${slug}`;
const service = (slug: string): SkId<'service'> => `sk:service:kansai:${slug}`;
const through = (slug: string): SkId<'through'> => `sk:through:kansai:${slug}`;
const ordinary: ServiceFareProducts = { required: [], optional: [], unsupportedRequired: [] };

function ride(
  from: string,
  to: string,
  options: Partial<ItineraryFareRide> = {},
): ItineraryFareRide {
  const start = station(from);
  const end = station(to);
  const endpoints = [graph.getStation(start)?.operatorId, graph.getStation(end)?.operatorId];
  const steps = graph.findShortestTrackPath(start, end, {
    operatorFilter: (id) => endpoints.includes(id),
  });
  const path = steps && graph.resolveSteps(steps, start);
  if (!path?.segmentIds.length) {
    throw new Error(`Fixture has no path: ${from} → ${to}.`);
  }
  return {
    legId: 'r0',
    boardStationId: start,
    alightStationId: end,
    segmentIds: path.segmentIds,
    operatorIds: path.operatorsInvolved,
    railLineIds: [...new Set(path.legs.map(({ railLineId }) => railLineId))],
    servicePatternId: service('fixture-ordinary'),
    serviceCategory: '普通',
    surcharges: [],
    throughServiceId: null,
    ...options,
  };
}

function fare(
  rides: ItineraryFareRide[],
  products: [SkId<'service'>, ServiceFareProducts][] = [],
  options: Partial<ItineraryFareRequest> = {},
) {
  return calculateItineraryFare(
    {
      itineraryId: 'itin-00000000',
      travelDate: '2026-12-05',
      ticketType: 'ordinary_paper',
      rides,
      ...options,
    },
    {
      ...context,
      serviceFareProducts: new Map([[service('fixture-ordinary'), ordinary], ...products]),
    },
  );
}

describe('Kansai itinerary fares', () => {
  it('coalesces consecutive JR West and JR Central rides across the Shin-Osaka interchange', () => {
    const result = fare(
      [
        ride('jr-central-kyoto', 'jr-central-shinosaka', {
          serviceCategory: 'ひかり',
          surcharges: ['limited_express_non_reserved'],
        }),
        ride('jr-west-shinosaka', 'jr-west-osaka', { legId: 'r1' }),
      ],
      [[service('fixture-ordinary'), { ...ordinary, optional: ['limited_express_non_reserved'] }]],
    );
    expect(result.status, result.statusReason).toBe('OK');
    expect(result.components.map(({ kind, quote }) => [kind, quote.totalAmountYen])).toEqual([
      ['base_fare', 580],
      ['surcharge', 870],
    ]);
    expect(result.totalAmountYen).toBe(1450);
    expect(
      result.tree[0]?.children.every((node) => node.rule?.validFrom && node.rule.ruleVersion),
    ).toBe(true);
    expect(() => assertHonestItineraryFare(result)).not.toThrow();
  });

  it('does not combine JR portions separated by another operator', () => {
    const result = fare([
      ride('jr-west-kyoto', 'jr-west-osaka'),
      ride('hankyu-osaka-umeda', 'hankyu-kyoto-kawaramachi', { legId: 'r1' }),
      ride('jr-west-kyoto', 'jr-west-yamashina', { legId: 'r2' }),
    ]);
    expect(result.status, result.statusReason).toBe('OK');
    expect(result.components.map(({ legIds }) => legIds)).toEqual([['r0'], ['r1'], ['r2']]);
  });

  it.each([
    [
      'hankyu-ksj-006931',
      'osaka-metro-ksj-007061',
      'hankyu-kyoto-senri-osaka-metro-sakaisuji',
      [160, 180],
    ],
    [
      'kyoto-subway-ksj-006157',
      'kintetsu-ksj-006203',
      'kintetsu-kyoto-kyoto-subway-karasuma',
      [210, 170],
    ],
    [
      'kyoto-subway-sanjo-keihan',
      'keihan-keihan-yamashina',
      'keihan-keishin-kyoto-subway-tozai',
      [210, 180],
    ],
    ['hanshin-ksj-007187', 'kintetsu-ksj-007317', 'hanshin-namba-kintetsu-nara', [220, 180]],
  ] as const)(
    'splits and prices the verified %s to %s connection',
    (from, to, boundary, amounts) => {
      const result = fare([ride(from, to, { throughServiceId: through(boundary) })]);
      expect(result.status, result.statusReason).toBe('OK');
      expect(result.components.map(({ quote }) => quote.totalAmountYen)).toEqual(amounts);
      expect(
        result.tree.every(({ children }) =>
          children.some(
            ({ rule }) => rule?.articleRef.includes('連絡') || rule?.articleRef.includes('乗継'),
          ),
        ),
      ).toBe(true);
    },
  );

  it('withholds unverified through prices on both components', () => {
    const result = fare(
      [
        ride('hanshin-ksj-007187', 'kintetsu-ksj-007317', {
          throughServiceId: through('hanshin-namba-kintetsu-nara'),
        }),
      ],
      [],
      { ticketType: 'ic_card' },
    );
    expect(result.status).toBe('UNSUPPORTED');
    expect(result.totalAmountYen).toBeNull();
    expect(result.components.map(({ quote }) => quote.breakdown)).toEqual([[], []]);
  });

  const hinotoriId = service('fixture-hinotori');
  const hinotori: ServiceFareProducts = {
    required: [['kintetsu_limited_express'], ['hinotori_regular', 'hinotori_premium']],
    optional: [],
    unsupportedRequired: [],
  };
  const hinotoriRide = (surcharges: ItineraryFareRide['surcharges']) =>
    ride('kintetsu-osaka-namba', 'kintetsu-ksj-007330', {
      servicePatternId: hinotoriId,
      serviceCategory: 'ひのとり',
      surcharges,
    });

  it.each([
    ['hinotori_regular', 100],
    ['hinotori_premium', 300],
  ] as const)('preserves each choice and prices it once in the %s plan', (tier, amount) => {
    const result = fare(
      [hinotoriRide(['kintetsu_limited_express', tier])],
      [[hinotoriId, hinotori]],
    );
    expect(result.status, result.statusReason).toBe('OK');
    expect(
      result.components
        .filter(({ kind }) => kind === 'surcharge')
        .map(({ quote }) => [quote.request.surchargeType, quote.totalAmountYen]),
    ).toEqual([
      ['kintetsu_limited_express', 520],
      [tier, amount],
    ]);
    expect(result.totalAmountYen).toBe(240 + 520 + amount);
    const encoded = structuredClone(result);
    expect(() => assertHonestItineraryFare(encoded)).not.toThrow();
  });

  it.each([
    ['kintetsu_limited_express'],
    ['kintetsu_limited_express', 'hinotori_regular', 'hinotori_premium'],
    ['kintetsu_limited_express', 'hinotori'],
  ] satisfies ItineraryFareRide['surcharges'][])(
    'emits unpriced components for an invalid required group %#',
    (...selection) => {
      const result = fare([hinotoriRide(selection)], [[hinotoriId, hinotori]]);
      expect(result).toMatchObject({ status: 'UNSUPPORTED', totalAmountYen: null });
      expect(result.components.find(({ quote }) => quote.status !== 'OK')?.quote).toMatchObject({
        status: 'UNSUPPORTED',
        totalAmountYen: null,
        breakdown: [],
      });
      expect(
        result.components
          .filter(
            ({ kind, quote }) => kind === 'surcharge' && quote.request.surchargeType !== undefined,
          )
          .map(({ quote }) => quote.request.surchargeType),
      ).toEqual(selection);
      expect(() => assertHonestItineraryFare(result)).not.toThrow();
    },
  );

  const patterns = kansaiRouteNetwork.serviceGraph.servicePatterns;
  const publishedContext = createKansaiItineraryFareContext(graph, patterns);
  const nozomiId = service('jr-central-nozomi-forward');
  const nozomi = (surcharges: ItineraryFareRide['surcharges'], travelDate = '2026-12-05') =>
    calculateItineraryFare(
      {
        itineraryId: 'itin-00000000',
        travelDate,
        ticketType: 'ordinary_paper',
        rides: [
          ride('jr-central-kyoto', 'jr-central-shinosaka', {
            servicePatternId: nozomiId,
            serviceCategory: 'のぞみ',
            surcharges,
          }),
        ],
      },
      publishedContext,
    );

  it('charges the reserved seat once and splits the Green alternative', () => {
    expect(nozomi(['limited_express_reserved'])).toMatchObject({
      status: 'OK',
      totalAmountYen: 3080,
      components: [
        { kind: 'base_fare', quote: { totalAmountYen: 580 } },
        { kind: 'surcharge', quote: { totalAmountYen: 2500 } },
      ],
    });
    expect(nozomi(['green_car'])).toMatchObject({
      status: 'OK',
      totalAmountYen: 3850,
      components: [
        { kind: 'base_fare', quote: { totalAmountYen: 580 } },
        {
          kind: 'surcharge',
          quote: {
            totalAmountYen: 3270,
            breakdown: [{ amountYen: 1970 }, { amountYen: 1300 }],
          },
        },
      ],
    });
    for (const choices of [
      ['limited_express_reserved', 'green_car'],
      ['limited_express_reserved', 'limited_express_reserved'],
    ] satisfies ItineraryFareRide['surcharges'][]) {
      const rejected = nozomi(choices);
      expect(rejected).toMatchObject({ status: 'UNSUPPORTED', totalAmountYen: null });
      expect(
        rejected.components
          .filter(({ kind }) => kind === 'surcharge')
          .map(({ quote }) => quote.totalAmountYen),
      ).toEqual([null, null, null]);
    }
  });

  it('preserves the base component when the Nozomi availability calendar runs out', () => {
    const result = nozomi(['limited_express_non_reserved'], '2027-04-01');
    expect(result).toMatchObject({
      status: 'MISSING_DATA',
      totalAmountYen: null,
      components: [
        { kind: 'base_fare', quote: { totalAmountYen: 580 } },
        { kind: 'surcharge', quote: { totalAmountYen: null } },
      ],
    });
  });

  it('offers neither GranClass on Nozomi nor Green on an inapplicable service', () => {
    const pattern = patterns.find(({ id }) => id === nozomiId);
    if (pattern === undefined) {
      throw new Error('Nozomi pattern missing');
    }
    expect(kansaiFareProductsForDate(pattern, '2026-12-25')?.required).toEqual([
      ['limited_express_reserved', 'green_car'],
    ]);
    const rejected = fare([
      ride('jr-west-kyoto', 'jr-west-shinosaka', {
        surcharges: ['green_car'],
      }),
    ]);
    expect(rejected).toMatchObject({ status: 'UNSUPPORTED', totalAmountYen: null });
  });

  it('emits an unpriced component for unsupportedRequired', () => {
    const result = fare(
      [ride('keihan-yodoyabashi', 'keihan-sanjo', { serviceCategory: 'ライナー' })],
      [[service('fixture-ordinary'), { ...ordinary, unsupportedRequired: ['ライナー券'] }]],
    );
    expect(result).toMatchObject({ status: 'UNSUPPORTED', totalAmountYen: null });
    expect(result.components.at(-1)?.quote).toMatchObject({
      status: 'UNSUPPORTED',
      totalAmountYen: null,
      breakdown: [],
    });
  });
});
