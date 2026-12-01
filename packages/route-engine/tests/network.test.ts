import { describe, expect, it } from 'vitest';
import {
  buildRouteNetwork,
  dayTypeOf,
  headwayAt,
  japaneseHolidaySource,
  type TransferAllowanceBasis,
  transferAllowanceMinutes,
} from '../src/index.ts';
import {
  band,
  connect,
  entity,
  frequency,
  line,
  networkInput,
  pattern,
  testId,
} from './fixtures.ts';

describe('buildRouteNetwork', () => {
  it('packs eligible stops, including one-sided offsets, and connects explicit interchanges only', () => {
    const input = networkInput(['a', 'b', 'c', 'd']);
    connect(input, line('rail', ['a', 'b', 'c']), [
      ['a', 'b'],
      ['b', 'c'],
    ]);
    const known = pattern('verified', ['a', 'b', 'c']);
    const freq = {
      ...frequency(known, [0, null, 12]),
      stopOffsets: [
        {
          stationId: testId('station', 'a'),
          arrivalOffsetMinutes: null,
          departureOffsetMinutes: 0,
        },
        {
          stationId: testId('station', 'b'),
          arrivalOffsetMinutes: null,
          departureOffsetMinutes: null,
        },
        {
          stationId: testId('station', 'c'),
          arrivalOffsetMinutes: 12,
          departureOffsetMinutes: null,
        },
      ],
    };
    input.serviceGraph.servicePatterns = [known, pattern('unverified', ['a', 'd'])];
    input.serviceGraph.frequencies = [freq];
    input.trackGraph.interchanges = [
      {
        ...entity('interchange', 'c-d'),
        fromStationId: testId('station', 'c'),
        toStationId: testId('station', 'd'),
        stationComplexId: testId('complex', 'c-d'),
        gateType: 'in_gate',
        walkingMinutes: null,
        stepFree: null,
        notes: null,
      },
    ];

    const network = buildRouteNetwork(input);
    expect(network.stationOffsets).toEqual(Int32Array.of(0, 1, 1, 2, 2));
    expect(network.stationStops).toEqual(Int32Array.of(0, 1));
    expect(network.runOffsets).toEqual(Int32Array.of(0, 2));
    expect(network.stopSequences).toEqual(Int32Array.of(0, 2));
    expect(network.stopStations).toEqual(Int32Array.of(0, 2));
    expect(network.arrivals).toEqual(Float64Array.of(Number.NaN, 12));
    expect(network.departures).toEqual(Float64Array.of(0, Number.NaN));
    expect(network.transferOffsets).toEqual(Int32Array.of(0, 0, 0, 1, 2));
    expect(network.transferTargets).toEqual(Int32Array.of(3, 2));
  });

  it('hashes data deterministically and preserves array order', () => {
    const input = networkInput(['a', 'b']);
    const { trackGraph, ...rest } = input;
    const original = buildRouteNetwork(input).networkVersion;
    expect(original).toMatch(/^[0-9a-f]{16}$/);
    expect(buildRouteNetwork({ trackGraph, ...rest }).networkVersion).toBe(original);
    expect(buildRouteNetwork(networkInput(['b', 'a'])).networkVersion).not.toBe(original);
    expect(buildRouteNetwork({ ...input, resolveServiceDay: () => false }).networkVersion).toBe(
      original,
    );
  });

  it('indexes only exact trips with usable stop times and preserves service-day seconds', () => {
    const input = networkInput(['a', 'b']);
    connect(input, line('rail', ['a', 'b']), [['a', 'b']]);
    const service = pattern('service', ['a', 'b']);
    input.serviceGraph.servicePatterns = [service];
    input.serviceGraph.trips = [
      {
        ...entity('trip', 'exact'),
        servicePatternId: service.id,
        calendarId: 'local',
        trainNumber: null,
        direction: 'outbound',
        schedulePrecision: 'timetable',
      },
      {
        ...entity('trip', 'demo'),
        servicePatternId: service.id,
        calendarId: 'local',
        trainNumber: null,
        direction: 'outbound',
        schedulePrecision: 'demo_synthetic',
      },
      {
        ...entity('trip', 'empty'),
        servicePatternId: service.id,
        calendarId: 'local',
        trainNumber: null,
        direction: 'outbound',
        schedulePrecision: 'timetable',
      },
    ];
    input.serviceGraph.stopTimes = [
      {
        ...entity('stoptime', 'later'),
        tripId: testId('trip', 'exact'),
        stationId: testId('station', 'b'),
        sequence: 2,
        arrivalTime: '24:06',
        departureTime: null,
        platformNumber: null,
      },
      {
        ...entity('stoptime', 'earlier'),
        tripId: testId('trip', 'exact'),
        stationId: testId('station', 'a'),
        sequence: 1,
        arrivalTime: null,
        departureTime: '23:59:30',
        platformNumber: null,
      },
      {
        ...entity('stoptime', 'demo'),
        tripId: testId('trip', 'demo'),
        stationId: testId('station', 'a'),
        sequence: 1,
        arrivalTime: null,
        departureTime: '23:59',
        platformNumber: null,
      },
    ];
    const network = buildRouteNetwork(input);
    expect(network.runs.map((run) => run.kind)).toEqual(['timetable']);
    expect(network.departures[0]).toBe(1439.5);
    expect(network.arrivals[1]).toBe(1446);
  });
});

describe('dayTypeOf and headwayAt', () => {
  it.each([
    ['2026-01-02', 'weekday'],
    ['2026-01-03', 'saturday'],
    ['2026-01-04', 'holiday'],
    ['2026-05-06', 'holiday'],
    ['2026-09-22', 'holiday'],
    ['2027-03-22', 'holiday'],
  ])('%s uses the %s schedule', (date, expected) => {
    expect(dayTypeOf(date)).toBe(expected);
  });

  it('rejects malformed and rollover dates and registers the licensed source', () => {
    expect(() => dayTypeOf('2026-02-29')).toThrow(RangeError);
    expect(() => dayTypeOf('2026-2-01')).toThrow(RangeError);
    expect(japaneseHolidaySource).toMatchObject({
      id: 'sk:source:jp:cao-syukujitsu',
      commercialUse: 'yes',
      redistribution: 'yes',
      shareAlike: false,
    });
  });

  it('matches exact, weekend and daily bands in that order with half-open service-day time', () => {
    const bands = [
      band('daily', 20),
      band('saturday_holiday', 15, 18),
      band('saturday', 12),
      band('weekday', 8),
    ];
    expect(headwayAt(bands, 'weekday', 360)).toEqual({ min: 8, max: 8 });
    expect(headwayAt(bands, 'saturday', 1440)).toEqual({ min: 12, max: 12 });
    expect(headwayAt(bands, 'holiday', 1499)).toEqual({ min: 15, max: 18 });
    expect(headwayAt([band('saturday_holiday'), band('daily', 20)], 'weekday', 360)).toEqual({
      min: 20,
      max: 20,
    });
    expect(headwayAt(bands, 'weekday', 1500)).toBeNull();
  });
});

const allowanceCases: [TransferAllowanceBasis, number, number][] = [
  [{ kind: 'same-station' }, 3, 5],
  [{ kind: 'hub-profile', gatePasses: 2, levelChanges: 3 }, 13, 20],
  [{ kind: 'interchange', gateType: 'in_gate' }, 6, 9],
  [{ kind: 'interchange', gateType: 'out_of_gate' }, 10, 15],
  [{ kind: 'default' }, 12, 18],
];

describe('transfer allowance', () => {
  it.each(allowanceCases)('uses the policy for %j', (basis, standard, relaxed) => {
    expect(transferAllowanceMinutes(basis, 'standard')).toBe(standard);
    expect(transferAllowanceMinutes(basis, 'relaxed')).toBe(relaxed);
  });
});
