import { DEFAULT_ROUTE_QUERY_OPTIONS, type RouteQuery } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import { buildRouteNetwork, luggageEffort, planRoute } from '../src/index.ts';
import { connect, frequency, line, networkInput, pattern, testId } from './fixtures.ts';

const query: RouteQuery = {
  ...DEFAULT_ROUTE_QUERY_OPTIONS,
  region: 'kansai',
  origin: { kind: 'station', stationId: testId('station', 'a') },
  destination: { kind: 'station', stationId: testId('station', 'd') },
  time: { kind: 'any_time', date: '2026-11-30' },
};

/** A fast ride with a change at `b`, and a slow direct one. All times are synthetic. */
function network() {
  const input = networkInput(['a', 'b', 'd']);
  connect(input, line('fast', ['a', 'b', 'd']), [
    ['a', 'b'],
    ['b', 'd'],
  ]);
  connect(input, line('slow', ['a', 'd']), [['a', 'd']]);
  for (const [service, minutes] of [
    [pattern('first', ['a', 'b'], ['fast']), 5],
    [pattern('second', ['b', 'd'], ['fast']), 5],
    [pattern('direct', ['a', 'd'], ['slow']), 90],
    [pattern('covered', ['a', 'd'], ['slow']), 120],
  ] as const) {
    if (service.id === testId('service', 'covered')) {
      service.serviceCategory = 'Covered';
    }
    input.serviceGraph.servicePatterns.push(service);
    input.serviceGraph.frequencies?.push(frequency(service, [0, minutes]));
  }
  return buildRouteNetwork(input);
}

const services = (result: ReturnType<typeof planRoute>) =>
  result.itineraries.map(({ legs }) =>
    legs.flatMap((leg) => (leg.kind === 'ride' ? [leg.servicePatternId.split(':').at(-1)] : [])),
  );

describe('route preferences', () => {
  it('puts the ride without a change first for luggage, and counts unchecked transfers', () => {
    expect(services(planRoute(network(), query))[0]).toEqual(['first', 'second']);
    const result = planRoute(network(), query, { preference: { kind: 'luggage' } });
    expect(services(result)[0]).toEqual(['direct']);
    const [direct, changing] = result.itineraries.map(luggageEffort);
    expect(direct).toMatchObject({ transfers: 0, withSteps: 0, stepsUnknown: 0 });
    expect(changing?.transfers).toBe(1);
  });

  it('keeps a slower ride that the pass pays for, which a plain search drops', () => {
    expect(services(planRoute(network(), query))).not.toContainEqual(['covered']);
    const result = planRoute(network(), query, {
      preference: { kind: 'pass', needsExtraTicket: (category) => category !== 'Covered' },
    });
    expect(services(result)[0]).toEqual(['covered']);
  });
});
