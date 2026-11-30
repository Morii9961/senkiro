import { DEFAULT_ROUTE_QUERY_OPTIONS, type RouteQuery } from '@senkiro/contracts';
import { buildRouteNetwork, planRoute } from '../src/index.ts';
import {
  area,
  entity,
  frequency,
  line,
  networkInput,
  pattern,
  segment,
  testId,
} from '../tests/fixtures.ts';

const stationName = (corridor: number, stop: number) => `corridor-${corridor}-stop-${stop}`;

function fixture() {
  const corridors = Array.from({ length: 18 }, (_, corridor) =>
    Array.from({ length: 48 }, (_, stop) => stationName(corridor, stop)),
  );
  const input = networkInput(corridors.flat());
  for (const [corridor, stops] of corridors.entries()) {
    const lineName = `corridor-${corridor}`;
    const trunk = line(lineName, stops);
    input.trackGraph.lines.push(trunk);
    for (const [index, stop] of stops.entries()) {
      const next = stops[index + 1];
      if (next !== undefined) {
        input.trackGraph.segments.push(segment(trunk, stop, next));
      }
    }
    const offsets = stops.map((_, index) => index * 2);
    for (const way of ['forward', 'reverse'] as const) {
      const run = pattern(`${lineName}-${way}`, way === 'forward' ? stops : [...stops].reverse(), [
        lineName,
      ]);
      input.serviceGraph.servicePatterns.push(run);
      input.serviceGraph.frequencies?.push(frequency(run, offsets));
    }
    if (corridor > 0) {
      for (const column of [10, 30]) {
        input.trackGraph.interchanges.push({
          ...entity('interchange', `row-${corridor}-${column}`),
          fromStationId: testId('station', stationName(corridor - 1, column)),
          toStationId: testId('station', stationName(corridor, column)),
          stationComplexId: testId('complex', `row-${corridor}-${column}`),
          gateType: 'in_gate',
          walkingMinutes: null,
          stepFree: null,
          notes: null,
        });
      }
    }
  }
  input.areas = [
    area(
      'origins',
      Array.from({ length: 8 }, (_, index) => stationName(index + 3, 2)),
    ),
    area(
      'destinations',
      Array.from({ length: 8 }, (_, index) => stationName(index + 5, 41)),
    ),
  ];
  return input;
}

export function benchmarkRoutes(now: () => number, samples: number, warmups: number) {
  const input = fixture();
  const start = now();
  const network = buildRouteNetwork(input);
  const buildMs = now() - start;
  const single: RouteQuery = {
    ...DEFAULT_ROUTE_QUERY_OPTIONS,
    region: 'kansai',
    time: { kind: 'any_time', date: '2026-11-30' },
    origin: { kind: 'station', stationId: testId('station', stationName(6, 2)) },
    destination: { kind: 'station', stationId: testId('station', stationName(8, 41)) },
  };
  const areaQuery: RouteQuery = {
    ...single,
    origin: { kind: 'area', areaId: testId('area', 'origins') },
    destination: { kind: 'area', areaId: testId('area', 'destinations') },
  };
  function measure(query: RouteQuery) {
    if (planRoute(network, query).status !== 'OK') {
      throw new Error('The synthetic benchmark must return a route.');
    }
    for (let index = 0; index < warmups; index++) {
      planRoute(network, query);
    }
    const durations = Array.from({ length: samples }, () => {
      const started = now();
      planRoute(network, query);
      return now() - started;
    }).sort((a, b) => a - b);
    return {
      p50: durations[Math.ceil(samples * 0.5) - 1] ?? 0,
      p95: durations[Math.ceil(samples * 0.95) - 1] ?? 0,
    };
  }
  return {
    stations: input.trackGraph.stations.length,
    patterns: input.serviceGraph.servicePatterns.length,
    segments: input.trackGraph.segments.length,
    interchanges: input.trackGraph.interchanges.length,
    buildMs,
    station: measure(single),
    area: measure(areaQuery),
  };
}
