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
  connect,
  entity,
  frequency,
  line,
  networkInput,
  pattern,
  segment,
  station,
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
    connect(input, line('rail', ['a', 'b', 'd']), [
      ['a', 'b'],
      ['b', 'd'],
    ]);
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
    connect(input, line('rail', ['a', 'b', 'c', 'd']), [
      ['a', 'b'],
      ['b', 'c'],
      ['c', 'd'],
    ]);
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
    connect(input, line('rail', ['a', 'b', 'c', 'd', 'e', 'f']), [
      ['a', 'b'],
      ['c', 'd'],
      ['a', 'd'],
      ['a', 'e'],
      ['f', 'd'],
    ]);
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
    connect(input, line('rail', ['a', 'b', 'd', 'e']), [
      ['a', 'd'],
      ['a', 'e'],
      ['b', 'd'],
    ]);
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
    connect(input, line('rail', ['a', 'd']), [['a', 'd']]);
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

  it('uses the graph calendar and does not replace a missed train with frequency', () => {
    const input = inputWithTrip();
    const alternative = pattern('other-id', ['a', 'd']);
    add(input, alternative, frequency(alternative, [0, 4]));
    input.serviceGraph.calendars = [
      {
        calendarId: 'weekday',
        weekdays: [true, true, true, true, true, false, false],
        startDate: null,
        endDate: null,
        addedDates: [],
        removedDates: [],
      },
    ];
    const network = buildRouteNetwork(input);
    const depart = (time: string) =>
      planRoute(
        network,
        query('a', 'd', { time: { kind: 'depart_at', date: '2026-11-30', time } }),
      );
    expect(depart('12:03').itineraries[0]?.legs[0]).toMatchObject({
      schedulePrecision: 'timetable',
      departureTime: '12:03',
    });
    expect(depart('12:04').status).toBe('NO_ROUTE');
  });

  it('blocks only the overlapping forward section after the last scheduled train', () => {
    const input = inputWithTrip();
    input.resolveServiceDay = () => true;
    input.trackGraph.stations.push(station('b'), station('e'));
    const rail = line('rail', ['a', 'b', 'd', 'e']);
    input.trackGraph.lines = [rail];
    input.trackGraph.segments = [
      segment(rail, 'a', 'b'),
      segment(rail, 'b', 'd'),
      segment(rail, 'd', 'e'),
    ];
    const local = pattern('longer', ['a', 'b', 'd', 'e']);
    const reverse = pattern('reverse', ['d', 'b', 'a']);
    add(input, local, frequency(local, [0, 2, 4, 6]));
    add(input, reverse, frequency(reverse, [0, 2, 4]));
    const network = buildRouteNetwork(input);
    const afterLast = (from: string, to: string) =>
      planRoute(
        network,
        query(from, to, {
          time: { kind: 'depart_at', date: '2026-11-30', time: '12:04' },
          maxTransfers: 0,
        }),
      );
    expect(afterLast('a', 'd').status).toBe('NO_ROUTE');
    expect(afterLast('d', 'e').status).toBe('OK');
    expect(afterLast('d', 'a').status).toBe('OK');
  });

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
    connect(input, line('rail', ['a', 'b', 'd']), [
      ['a', 'b'],
      ['b', 'd'],
    ]);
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
  connect(input, line('rail', ['a', 'b', 'd']), [
    ['a', 'b'],
    ['b', 'd'],
  ]);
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

describe('through-service boundary handoff', () => {
  function handoffFixture() {
    const input = networkInput([]);
    input.trackGraph.stations = [
      station('a', undefined, 'west'),
      station('b-west', 'border', 'west'),
      station('b-east', 'border', 'east'),
      station('c', undefined, 'east'),
    ];
    input.trackGraph.complexes = [
      {
        ...entity('complex', 'border'),
        stationIds: [testId('station', 'b-west'), testId('station', 'b-east')],
        coordinates: [0, 0],
        wardOrCity: null,
        explicitlyExcluded: [],
      },
    ];
    const west = line('west', ['a', 'b-west'], 'west');
    const east = line('east', ['b-east', 'c'], 'east');
    input.trackGraph.lines = [west, east];
    const westSegment = segment(west, 'a', 'b-west');
    const eastSegment = segment(east, 'b-east', 'c');
    input.trackGraph.segments = [westSegment, eastSegment];
    const through = {
      ...entity('through', 'west-east'),
      boundaryStationId: testId('station', 'b-east'),
      fromRailLineId: west.id,
      toRailLineId: east.id,
      operatorIds: [west.operatorId, east.operatorId],
      serviceDescription: 'Synthetic dual-entity through handoff',
      notes: null,
    };
    input.serviceGraph.throughServices = [through];
    return { input, west, east, westSegment, eastSegment, through };
  }

  it('keeps a compliant boundary handoff as one ride at maxTransfers=0 in both directions', () => {
    const { input, west, east, westSegment, eastSegment, through } = handoffFixture();
    const forward = {
      ...pattern('through-forward', ['a', 'b-west', 'b-east', 'c'], ['west', 'east'], 'west'),
      throughServiceId: through.id,
    };
    const reverse = {
      ...pattern('through-reverse', ['c', 'b-east', 'b-west', 'a'], ['east', 'west'], 'east'),
      throughServiceId: through.id,
    };
    add(input, forward, frequency(forward, [0, 8, 8, 20], [band('daily', 10)]));
    add(input, reverse, frequency(reverse, [0, 12, 12, 20], [band('daily', 10)]));
    const network = buildRouteNetwork(input);

    const forwardResult = planRoute(network, query('a', 'c', { maxTransfers: 0 }));
    expect(forwardResult.status).toBe('OK');
    expect(forwardResult.itineraries).toHaveLength(1);
    expect(forwardResult.itineraries[0]).toMatchObject({
      transfers: 0,
      operatorIds: [west.operatorId, east.operatorId],
      duration: { nature: 'frequency', minMinutes: 20, expectedMinutes: 25, maxMinutes: 30 },
      legs: [
        {
          kind: 'ride',
          throughServiceId: through.id,
          operatorIds: [west.operatorId, east.operatorId],
          stopStationIds: forward.stopStationIds,
          segmentIds: [westSegment.id, eastSegment.id],
          rideMinutes: 20,
        },
      ],
    });
    const forwardItinerary = forwardResult.itineraries[0];
    if (forwardItinerary !== undefined) {
      expect(() => assertRouteItinerary(forwardItinerary)).not.toThrow();
    }

    const reverseResult = planRoute(network, query('c', 'a', { maxTransfers: 0 }));
    expect(reverseResult.status).toBe('OK');
    expect(reverseResult.itineraries).toHaveLength(1);
    expect(reverseResult.itineraries[0]).toMatchObject({
      transfers: 0,
      operatorIds: [east.operatorId, west.operatorId],
      duration: { nature: 'frequency', minMinutes: 20, expectedMinutes: 25, maxMinutes: 30 },
      legs: [
        {
          kind: 'ride',
          throughServiceId: through.id,
          operatorIds: [east.operatorId, west.operatorId],
          stopStationIds: reverse.stopStationIds,
          segmentIds: [eastSegment.id, westSegment.id],
          rideMinutes: 20,
        },
      ],
    });

    // Handoff alone without traversing any physical segment is not a ride.
    expect(planRoute(network, query('b-west', 'b-east', { maxTransfers: 0 })).status).toBe(
      'NO_ROUTE',
    );
    // Single-side segment does not claim throughServiceId.
    expect(planRoute(network, query('a', 'b-west')).itineraries[0]?.legs[0]).toMatchObject({
      throughServiceId: null,
      operatorIds: [west.operatorId],
      segmentIds: [westSegment.id],
    });
  });

  it('rejects a gap inside the same complex that is not that through-service boundary', () => {
    // Case 1: no throughServiceId
    const withoutThrough = handoffFixture();
    const noThrough = pattern(
      'no-through',
      ['a', 'b-west', 'b-east', 'c'],
      ['west', 'east'],
      'west',
    );
    add(withoutThrough.input, noThrough, frequency(noThrough, [0, 8, 8, 20]));
    expect(
      planRoute(buildRouteNetwork(withoutThrough.input), query('a', 'c', { maxTransfers: 0 }))
        .status,
    ).toBe('NO_ROUTE');

    // Case 2: throughServiceId points to a different boundary station inside the same complex
    const wrongBoundary = handoffFixture();
    wrongBoundary.input.trackGraph.stations.push(station('b-other', 'border', 'other'));
    wrongBoundary.input.trackGraph.complexes[0]?.stationIds.push(testId('station', 'b-other'));
    wrongBoundary.through.boundaryStationId = testId('station', 'b-other');
    const badBoundary = {
      ...pattern('bad-boundary', ['a', 'b-west', 'b-east', 'c'], ['west', 'east'], 'west'),
      throughServiceId: wrongBoundary.through.id,
    };
    add(wrongBoundary.input, badBoundary, frequency(badBoundary, [0, 8, 8, 20]));
    expect(
      planRoute(buildRouteNetwork(wrongBoundary.input), query('a', 'c', { maxTransfers: 0 }))
        .status,
    ).toBe('NO_ROUTE');

    // Case 3: station operator is not in ThroughService.operatorIds
    const wrongOperator = handoffFixture();
    wrongOperator.through.operatorIds = [wrongOperator.west.operatorId];
    const badOperator = {
      ...pattern('bad-operator', ['a', 'b-west', 'b-east', 'c'], ['west', 'east'], 'west'),
      throughServiceId: wrongOperator.through.id,
    };
    add(wrongOperator.input, badOperator, frequency(badOperator, [0, 8, 8, 20]));
    expect(
      planRoute(buildRouteNetwork(wrongOperator.input), query('a', 'c', { maxTransfers: 0 }))
        .status,
    ).toBe('NO_ROUTE');

    // Case 4: ordinary interchange still works with maxTransfers=1 when separate valid patterns exist
    const normalTransfer = handoffFixture();
    const invalidGap = pattern(
      'invalid-gap',
      ['a', 'b-west', 'b-east', 'c'],
      ['west', 'east'],
      'west',
    );
    const westOnly = pattern('west-only', ['a', 'b-west'], ['west'], 'west');
    const eastOnly = pattern('east-only', ['b-east', 'c'], ['east'], 'east');
    add(normalTransfer.input, invalidGap, frequency(invalidGap, [0, 8, 8, 20]));
    add(normalTransfer.input, westOnly, frequency(westOnly, [0, 8]));
    add(normalTransfer.input, eastOnly, frequency(eastOnly, [0, 12]));
    normalTransfer.input.trackGraph.interchanges.push({
      ...entity('interchange', 'b-west--b-east'),
      fromStationId: testId('station', 'b-west'),
      toStationId: testId('station', 'b-east'),
      stationComplexId: testId('complex', 'border'),
      gateType: 'in_gate',
      walkingMinutes: null,
      stepFree: null,
      notes: null,
    });
    const network = buildRouteNetwork(normalTransfer.input);
    expect(planRoute(network, query('a', 'c', { maxTransfers: 0 })).status).toBe('NO_ROUTE');
    expect(planRoute(network, query('a', 'c', { maxTransfers: 1 })).itineraries[0]).toMatchObject({
      transfers: 1,
      legs: [{ kind: 'ride' }, { kind: 'transfer' }, { kind: 'ride' }],
    });
  });

  it('rejects a gap across different complexes or an unregistered complex', () => {
    const differentComplex = handoffFixture();
    differentComplex.input.trackGraph.stations = [
      station('a', undefined, 'west'),
      station('b-west', 'border-west', 'west'),
      station('b-east', 'border-east', 'east'),
      station('c', undefined, 'east'),
    ];
    differentComplex.input.trackGraph.complexes = [
      {
        ...entity('complex', 'border-west'),
        stationIds: [testId('station', 'b-west')],
        coordinates: [0, 0],
        wardOrCity: null,
        explicitlyExcluded: [],
      },
      {
        ...entity('complex', 'border-east'),
        stationIds: [testId('station', 'b-east')],
        coordinates: [0, 0],
        wardOrCity: null,
        explicitlyExcluded: [],
      },
    ];
    const acrossDifferent = {
      ...pattern('different-complex', ['a', 'b-west', 'b-east', 'c'], ['west', 'east'], 'west'),
      throughServiceId: differentComplex.through.id,
    };
    add(differentComplex.input, acrossDifferent, frequency(acrossDifferent, [0, 8, 8, 20]));
    expect(
      planRoute(buildRouteNetwork(differentComplex.input), query('a', 'c', { maxTransfers: 0 }))
        .status,
    ).toBe('NO_ROUTE');

    const unregisteredComplex = handoffFixture();
    unregisteredComplex.input.trackGraph.complexes = [];
    const acrossUnregistered = {
      ...pattern('unregistered-complex', ['a', 'b-west', 'b-east', 'c'], ['west', 'east'], 'west'),
      throughServiceId: unregisteredComplex.through.id,
    };
    add(
      unregisteredComplex.input,
      acrossUnregistered,
      frequency(acrossUnregistered, [0, 8, 8, 20]),
    );
    expect(
      planRoute(buildRouteNetwork(unregisteredComplex.input), query('a', 'c', { maxTransfers: 0 }))
        .status,
    ).toBe('NO_ROUTE');
  });
});
