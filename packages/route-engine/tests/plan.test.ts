import {
  assertRouteItinerary,
  createUnpricedFareQuote,
  createUnpricedItineraryFare,
  DEFAULT_ROUTE_QUERY_OPTIONS,
  type FareQuote,
  type ItineraryFareRequest,
  type RoutePlaceRef,
  type RouteQuery,
  type ServiceFrequency,
  type ServicePattern,
} from '@senkiro/contracts';
import { describe, expect, it, vi } from 'vitest';
import { buildRouteNetwork, planRoute, type RouteNetworkInput } from '../src/index.ts';
import {
  area,
  band,
  entity,
  frequency,
  line,
  networkInput,
  pattern,
  segment,
  testId,
} from './fixtures.ts';

const stationRef = (name: string): RoutePlaceRef => ({
  kind: 'station',
  stationId: testId('station', name),
});
const query = (from = 'a', to = 'd', options: Partial<RouteQuery> = {}): RouteQuery => ({
  ...DEFAULT_ROUTE_QUERY_OPTIONS,
  region: 'kansai',
  origin: stationRef(from),
  destination: stationRef(to),
  time: { kind: 'any_time', date: '2026-11-30' },
  ...options,
});

function add(input: RouteNetworkInput, service: ServicePattern, freq?: ServiceFrequency) {
  input.serviceGraph.servicePatterns.push(service);
  if (freq !== undefined) {
    input.serviceGraph.frequencies?.push(freq);
  }
}

function addInterchange(
  input: RouteNetworkInput,
  from: string,
  to: string,
  stepFree: boolean | null,
) {
  input.trackGraph.interchanges.push({
    ...entity('interchange', `${from}-${to}`),
    fromStationId: testId('station', from),
    toStationId: testId('station', to),
    stationComplexId: testId('complex', 'hub'),
    gateType: 'out_of_gate',
    walkingMinutes: null,
    stepFree,
    notes: null,
  });
}

describe('frequency RAPTOR', () => {
  it('keeps a through service in one leg and reports ordered rail segments and operators', () => {
    const input = networkInput(['a', 'b', 'c', 'd']);
    const west = line('west', ['a', 'b', 'c'], 'west');
    const east = line('east', ['c', 'd'], 'east');
    const through = {
      ...entity('through', 'west-east'),
      boundaryStationId: testId('station', 'c'),
      fromRailLineId: west.id,
      toRailLineId: east.id,
      operatorIds: [west.operatorId, east.operatorId],
      serviceDescription: 'Synthetic through service',
      notes: null,
    };
    input.trackGraph.lines = [west, east];
    input.trackGraph.segments = [
      segment(west, 'a', 'b'),
      segment(west, 'b', 'c'),
      segment(east, 'c', 'd'),
    ];
    input.serviceGraph.throughServices = [through];
    const service = {
      ...pattern('west-east', ['a', 'b', 'c', 'd'], ['west', 'east'], 'west'),
      throughServiceId: through.id,
    };
    add(input, service, frequency(service, [0, null, 9, 20], [band('weekday', 10, 20)]));
    const network = buildRouteNetwork(input);
    const result = planRoute(network, query('a', 'd', { maxTransfers: 0 }));
    const itinerary = result.itineraries[0];
    expect(result.status).toBe('OK');
    expect(itinerary).toMatchObject({
      transfers: 0,
      duration: { nature: 'frequency', minMinutes: 20, expectedMinutes: 27.5, maxMinutes: 40 },
      operatorIds: [west.operatorId, east.operatorId],
      stepFree: true,
      legs: [
        {
          kind: 'ride',
          throughServiceId: through.id,
          tripId: null,
          trainNumber: null,
          departureTime: null,
          arrivalTime: null,
          stopStationIds: service.stopStationIds,
          segmentIds: input.trackGraph.segments.map((section) => section.id),
          headway: { min: 10, max: 20 },
        },
      ],
    });
    if (itinerary !== undefined) {
      expect(() => assertRouteItinerary(itinerary)).not.toThrow();
    }
    expect(planRoute(network, query('b', 'd')).status).toBe('NO_ROUTE');
    expect(planRoute(network, query('a', 'c')).itineraries[0]?.legs[0]).toMatchObject({
      throughServiceId: null,
      operatorIds: [west.operatorId],
    });
  });

  it('propagates unknown waiting bounds and exposes only supported warnings', () => {
    const input = networkInput(['a', 'b', 'd']);
    const early = pattern('early', ['a', 'b']);
    const next = pattern('next', ['b', 'd']);
    delete next.fareProducts;
    add(input, early, frequency(early, [0, 5], []));
    add(input, next, frequency(next, [0, 8]));
    const result = planRoute(buildRouteNetwork(input), query());
    expect(result.itineraries[0]).toMatchObject({
      duration: { nature: 'frequency', minMinutes: 16, expectedMinutes: null, maxMinutes: null },
      warnings: [
        { code: 'frequency-schedule', legIds: ['r0', 'r1'] },
        { code: 'transfer-estimated', legIds: ['t0'] },
        { code: 'step-free-unverified', legIds: ['t0'] },
        { code: 'fare-products-unverified', legIds: ['r1'] },
        { code: 'fare-unavailable', legIds: [] },
      ],
    });
    expect(result.itineraries[0]?.legs[1]).toMatchObject({
      allowanceMinutes: 3,
      allowancePolicy: 'sk-transfer-allowance-v1',
      walkingMinutes: null,
    });
  });

  it('limits transfers, reports no route and rejects unsupported or invalid queries', () => {
    const input = networkInput(['a', 'b', 'c', 'd', 'gap']);
    for (const [from, to] of [
      ['a', 'b'],
      ['b', 'c'],
      ['c', 'd'],
    ] as const) {
      const service = pattern(`${from}-${to}`, [from, to]);
      add(input, service, frequency(service, [0, 4]));
    }
    const network = buildRouteNetwork(input);
    expect(planRoute(network, query('a', 'd', { maxTransfers: 1 })).status).toBe('NO_ROUTE');
    expect(planRoute(network, query('a', 'd', { maxTransfers: 2 })).itineraries[0]?.transfers).toBe(
      2,
    );
    expect(planRoute(network, query('a', 'gap')).status).toBe('NO_ROUTE');
    expect(planRoute(network, query('a', 'd', { region: 'kanto' })).status).toBe(
      'UNSUPPORTED_REGION',
    );
    expect(planRoute(network, query('a', 'd', { maxTransfers: 6 })).status).toBe('INVALID_QUERY');
    expect(
      planRoute(network, query('a', 'd', { time: { kind: 'any_time', date: '2026-02-30' } }))
        .status,
    ).toBe('INVALID_QUERY');
  });

  it('removes a known blocked transfer and places unverified transfers after verified routes', () => {
    const input = networkInput(['a', 'b', 'c', 'd', 'e', 'f']);
    for (const [from, to, minutes] of [
      ['a', 'b', 2],
      ['c', 'd', 1],
      ['a', 'd', 35],
      ['a', 'e', 2],
      ['f', 'd', 2],
    ] as const) {
      const service = pattern(`${from}-${to}`, [from, to]);
      add(input, service, frequency(service, [0, minutes], [band('daily', 2)]));
    }
    addInterchange(input, 'b', 'c', false);
    addInterchange(input, 'e', 'f', null);
    const network = buildRouteNetwork(input);
    const fastest = planRoute(network, query());
    expect(fastest.itineraries[0]?.stepFree).toBe(false);
    const accessible = planRoute(network, query('a', 'd', { sort: 'step_free' }));
    expect(accessible.itineraries.map((route) => route.stepFree)).toEqual([true, null]);
  });

  it('reserves each reachable origin member before filling remaining slots', () => {
    const input = networkInput(['a', 'b', 'c', 'd', 'e']);
    input.areas = [area('origin', ['a', 'b', 'c'])];
    input.trackGraph.complexes = [
      {
        ...entity('complex', 'target'),
        stationIds: [testId('station', 'd'), testId('station', 'e')],
        coordinates: [0, 0],
        wardOrCity: null,
        explicitlyExcluded: [],
      },
    ];
    for (const [from, to, minutes] of [
      ['a', 'd', 4],
      ['a', 'e', 7],
      ['b', 'd', 50],
    ] as const) {
      const service = pattern(`${from}-${to}`, [from, to]);
      add(input, service, frequency(service, [0, minutes]));
    }
    const result = planRoute(
      buildRouteNetwork(input),
      query('a', 'd', {
        origin: { kind: 'area', areaId: testId('area', 'origin') },
        destination: { kind: 'complex', complexId: testId('complex', 'target') },
        maxItineraries: 2,
      }),
    );
    expect(result.expandedOriginIds).toEqual(['a', 'b', 'c'].map((id) => testId('station', id)));
    expect(result.expandedDestinationIds).toEqual(['d', 'e'].map((id) => testId('station', id)));
    expect(result.itineraries.map((route) => route.originStationId)).toEqual(
      ['a', 'b'].map((id) => testId('station', id)),
    );
    expect(
      result.itineraries.every((route) =>
        route.warnings.some(({ code }) => code === 'endpoint-differs'),
      ),
    ).toBe(true);
  });
});

describe('timetable RAPTOR', () => {
  function inputWithTrip() {
    const input = networkInput(['a', 'd']);
    const service = pattern('weekday', ['a', 'd']);
    add(input, service, frequency(service, [0, 10]));
    input.serviceGraph.trips = [
      {
        ...entity('trip', 'official'),
        servicePatternId: service.id,
        trainNumber: 'Fixture 1',
        calendarId: 'weekday',
        direction: 'outbound',
        schedulePrecision: 'timetable',
      },
    ];
    input.serviceGraph.stopTimes = [
      {
        ...entity('stoptime', 'a'),
        tripId: testId('trip', 'official'),
        stationId: testId('station', 'a'),
        sequence: 1,
        departureTime: '12:03',
        arrivalTime: null,
        platformNumber: null,
      },
      {
        ...entity('stoptime', 'd'),
        tripId: testId('trip', 'official'),
        stationId: testId('station', 'd'),
        sequence: 2,
        departureTime: null,
        arrivalTime: '12:08',
        platformNumber: null,
      },
    ];
    return input;
  }

  it.each([undefined, false, null])('uses frequency when the resolver gives %s', (resolution) => {
    const input = inputWithTrip();
    if (resolution !== undefined) {
      input.resolveServiceDay = () => resolution;
    }
    const result = planRoute(buildRouteNetwork(input), query());
    expect(result.itineraries[0]?.schedulePrecision).toBe('frequency');
    expect(result.itineraries[0]?.legs[0]).toMatchObject({ tripId: null, departureTime: null });
    input.serviceGraph.frequencies = [];
    expect(planRoute(buildRouteNetwork(input), query()).status).toBe('NO_ROUTE');
  });

  it('uses the exact run on a confirmed operating date and scans arrive-by backwards', () => {
    const input = inputWithTrip();
    input.resolveServiceDay = vi.fn((id, date) => id === 'weekday' && date === '2026-11-30');
    const network = buildRouteNetwork(input);
    const forward = planRoute(network, query());
    expect(input.resolveServiceDay).toHaveBeenCalledWith('weekday', '2026-11-30');
    expect(forward.itineraries[0]).toMatchObject({
      duration: { nature: 'timetable', minMinutes: 8, expectedMinutes: 8, maxMinutes: 8 },
      legs: [
        {
          tripId: testId('trip', 'official'),
          trainNumber: 'Fixture 1',
          departureTime: '12:03',
          arrivalTime: '12:08',
          rideMinutes: 5,
        },
      ],
    });
    const arrived = planRoute(
      network,
      query('a', 'd', {
        time: { kind: 'arrive_by', date: '2026-11-30', time: '12:08' },
      }),
    );
    expect(arrived.itineraries[0]?.id).toBe(forward.itineraries[0]?.id);
    expect(
      planRoute(
        network,
        query('a', 'd', {
          time: { kind: 'arrive_by', date: '2026-11-30', time: '12:07' },
        }),
      ).status,
    ).toBe('NO_ROUTE');
    expect(
      planRoute(
        network,
        query('a', 'd', {
          time: { kind: 'any_time', date: '2026-12-01' },
        }),
      ).itineraries[0]?.schedulePrecision,
    ).toBe('frequency');
  });
});

describe('Pareto filtering and sorting', () => {
  function makeInput() {
    const input = networkInput(['a', 'b', 'd']);
    const slower = pattern('dominated', ['a', 'd']);
    const direct = pattern('ordinary', ['a', 'd']);
    const express = {
      ...pattern('express', ['a', 'd'], ['bullet']),
      fareProducts: {
        required: [['limited_express_reserved' as const]],
        optional: [],
        unsupportedRequired: [],
      },
    };
    const trunk = line('bullet', ['a', 'd'], 'bullet', 'shinkansen');
    input.trackGraph.lines = [trunk];
    input.trackGraph.segments = [segment(trunk, 'a', 'd')];
    const first = pattern('first', ['a', 'b']);
    const second = pattern('second', ['b', 'd']);
    for (const [service, last] of [
      [slower, 30],
      [direct, 20],
      [express, 3],
      [first, 3],
      [second, 3],
    ] as const) {
      add(input, service, frequency(service, [0, last], [band('daily', 2)]));
    }
    return input;
  }

  it('filters dominated routes and sorts fastest and fewest transfers with train filters', () => {
    const network = buildRouteNetwork(makeInput());
    const fastest = planRoute(network, query());
    expect(fastest.itineraries.map((route) => route.duration.expectedMinutes)).toEqual([4, 11, 21]);
    expect(fastest.itineraries[0]?.usesShinkansen).toBe(true);
    expect(
      planRoute(network, query('a', 'd', { sort: 'fewest_transfers' })).itineraries.map(
        (route) => route.transfers,
      ),
    ).toEqual([0, 0, 1]);
    for (const filters of [{ allowShinkansen: false }, { allowSurchargeTrains: false }]) {
      expect(
        planRoute(network, query('a', 'd', filters)).itineraries[0]?.duration.expectedMinutes,
      ).toBe(11);
    }
  });

  it('sorts injected prices first and explicitly degrades without a calculator', () => {
    const network = buildRouteNetwork(makeInput());
    const cheapest = query('a', 'd', { sort: 'cheapest' });
    const priced = vi.fn((request: ItineraryFareRequest) => {
      const ride = request.rides[0];
      if (ride === undefined || ride.servicePatternId === testId('service', 'express')) {
        return createUnpricedItineraryFare(request, 'MISSING_DATA', 'Synthetic unavailable case');
      }
      const totalAmountYen = request.rides.length > 1 ? 100 : 250;
      const quoteBase = createUnpricedFareQuote(
        {
          id: testId('quote', 'synthetic'),
          request: {
            originStationId: ride.boardStationId,
            destinationStationId: ride.alightStationId,
            ticketType: request.ticketType,
            travelDate: request.travelDate,
          },
          isSyntheticTariff: true,
          tariffDisclaimer: 'Synthetic fixture',
          actualPath: null,
          billedPath: null,
          provenance: entity('quote', 'synthetic').provenance,
          validityDays: null,
          stopoverAllowed: null,
          ruleVersionUsed: null,
        },
        'MISSING_DATA',
        'Synthetic fixture',
      );
      const quote: FareQuote = {
        ...quoteBase,
        status: 'OK',
        totalAmountYen,
        breakdown: [
          {
            productKind: 'base_fare',
            amountYen: totalAmountYen,
            label: 'Synthetic',
            operatorId: ride.operatorIds[0] ?? null,
            distanceKm: null,
            dataNature: 'synthetic',
            notes: 'Synthetic fixture',
          },
        ],
      };
      return {
        status: 'OK' as const,
        itineraryId: request.itineraryId,
        travelDate: request.travelDate,
        ticketType: request.ticketType,
        totalAmountYen,
        tree: [],
        disclaimers: [],
        statusReason: 'Synthetic fixture',
        components: [
          {
            id: 'base',
            kind: 'base_fare' as const,
            legIds: request.rides.map(({ legId }) => legId),
            operatorIds: ride.operatorIds,
            quote,
          },
        ],
      };
    });
    const result = planRoute(network, cheapest, { fareCalculator: priced });
    expect(result.itineraries.map((route) => route.fare?.totalAmountYen)).toEqual([100, 250, null]);
    expect(
      result.itineraries.at(-1)?.warnings.some(({ code }) => code === 'fare-unavailable'),
    ).toBe(true);
    expect(
      priced.mock.calls.some(
        ([request]) => request.rides[0]?.surcharges[0] === 'limited_express_reserved',
      ),
    ).toBe(true);
    const degraded = planRoute(network, cheapest);
    expect(degraded.statusReason).toContain('fastest');
    expect(degraded.itineraries[0]?.duration.expectedMinutes).toBe(4);
  });
});

it('leaves segment IDs empty when the same service lines allow two different chains', () => {
  const input = networkInput(['a', 'b', 'd']);
  const trunk = line('rail', ['a', 'b', 'd']);
  input.trackGraph.lines = [trunk];
  input.trackGraph.segments = [
    segment(trunk, 'a', 'd'),
    segment(trunk, 'a', 'b'),
    segment(trunk, 'b', 'd'),
  ];
  const service = pattern('ambiguous', ['a', 'd']);
  add(input, service, frequency(service, [0, 10]));
  const result = planRoute(buildRouteNetwork(input), query());
  expect(result.itineraries[0]?.legs[0]).toMatchObject({ segmentIds: [], rideMinutes: 10 });
});

it('preserves frequency duration bounds when connecting to an exact trip', () => {
  const input = networkInput(['a', 'b', 'd']);
  const local = pattern('frequency-leg', ['a', 'b']);
  const exact = pattern('exact-leg', ['b', 'd']);
  add(input, local, frequency(local, [0, 4], [band('daily', 2)]));
  add(input, exact);
  const trip = {
    ...entity('trip', 'exact-leg'),
    servicePatternId: exact.id,
    calendarId: 'local',
    trainNumber: null,
    direction: 'outbound' as const,
    schedulePrecision: 'timetable' as const,
  };
  input.serviceGraph.trips = [trip];
  input.serviceGraph.stopTimes = [
    {
      ...entity('stoptime', 'b'),
      tripId: trip.id,
      stationId: testId('station', 'b'),
      sequence: 1,
      departureTime: '12:10',
      arrivalTime: null,
      platformNumber: null,
    },
    {
      ...entity('stoptime', 'd'),
      tripId: trip.id,
      stationId: testId('station', 'd'),
      sequence: 2,
      departureTime: null,
      arrivalTime: '12:18',
      platformNumber: null,
    },
  ];
  input.resolveServiceDay = () => true;
  const network = buildRouteNetwork(input);
  expect(planRoute(network, query()).itineraries[0]).toMatchObject({
    duration: { nature: 'frequency', minMinutes: 15, expectedMinutes: 16, maxMinutes: 17 },
    legs: [
      { schedulePrecision: 'frequency', departureTime: null },
      { walkingMinutes: null },
      { schedulePrecision: 'timetable', departureTime: '12:10' },
    ],
  });
  expect(
    planRoute(
      network,
      query('a', 'd', {
        time: { kind: 'depart_at', date: '2026-11-30', time: '12:02' },
      }),
    ).status,
  ).toBe('NO_ROUTE');
});
