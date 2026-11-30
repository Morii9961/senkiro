import {
  DEFAULT_ROUTE_QUERY_OPTIONS,
  type RoutePlaceRef,
  type RouteQuery,
} from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import { buildRouteNetwork, planRoute, type RouteNetworkInput } from '../src/index.ts';
import {
  area,
  entity,
  frequency,
  line,
  networkInput,
  pattern,
  segment,
  testId,
} from './fixtures.ts';

const station = (name: string): RoutePlaceRef => ({
  kind: 'station',
  stationId: testId('station', name),
});
const query = (origin: RoutePlaceRef, destination: RoutePlaceRef): RouteQuery => ({
  ...DEFAULT_ROUTE_QUERY_OPTIONS,
  region: 'kansai',
  time: { kind: 'any_time', date: '2026-11-30' },
  origin,
  destination,
});

function link(input: RouteNetworkInput, name: string, from: string, to: string, minutes: number) {
  const railLine = line(name, [from, to], name, name === 'shinkansen' ? 'shinkansen' : 'trunk');
  const service = pattern(name, [from, to], [name], name);
  input.trackGraph.lines.push(railLine);
  input.trackGraph.segments.push(segment(railLine, from, to));
  input.serviceGraph.servicePatterns.push(service);
  input.serviceGraph.frequencies?.push(frequency(service, [0, minutes]));
}

describe('Phase 2 synthetic acceptance fixtures', () => {
  it('keeps four service families for both Kyoto areas', () => {
    const origins = ['jr-osaka', 'hankyu-umeda', 'keihan-yodoyabashi', 'shinkansen-shinosaka'];
    const input = networkInput([...origins, 'kyoto-station', 'kyoto-shijo']);
    input.areas = [
      { ...area('osaka-umeda', origins), id: 'sk:area:kansai:osaka-umeda' },
      { ...area('kyoto-shijo', ['kyoto-shijo']), id: 'sk:area:kansai:kyoto-shijo' },
      { ...area('kyoto-station', ['kyoto-station']), id: 'sk:area:kansai:kyoto-station' },
    ];
    // All times and links in this scenario are synthetic.
    link(input, 'jr-special-rapid', 'jr-osaka', 'kyoto-station', 28);
    link(input, 'hankyu', 'hankyu-umeda', 'kyoto-shijo', 45);
    link(input, 'keihan', 'keihan-yodoyabashi', 'kyoto-shijo', 49);
    link(input, 'shinkansen', 'shinkansen-shinosaka', 'kyoto-station', 16);
    link(input, 'kyoto-connector-east', 'kyoto-station', 'kyoto-shijo', 5);
    link(input, 'kyoto-connector-west', 'kyoto-shijo', 'kyoto-station', 5);

    const network = buildRouteNetwork(input);
    for (const destination of [
      'sk:area:kansai:kyoto-shijo',
      'sk:area:kansai:kyoto-station',
    ] as const) {
      const result = planRoute(
        network,
        query(
          { kind: 'area', areaId: 'sk:area:kansai:osaka-umeda' },
          { kind: 'area', areaId: destination },
        ),
      );
      expect(result.status).toBe('OK');
      expect(result.itineraries.map((route) => route.operatorIds[0]).sort()).toEqual(
        ['hankyu', 'jr-special-rapid', 'keihan', 'shinkansen'].map((name) =>
          testId('operator', name),
        ),
      );
      for (const itinerary of result.itineraries) {
        expect(itinerary.fare).toBeNull();
        expect(itinerary.warnings.some(({ code }) => code === 'endpoint-differs')).toBe(true);
        for (const leg of itinerary.legs) {
          if (leg.kind === 'ride') {
            expect(leg).toMatchObject({
              departureTime: null,
              arrivalTime: null,
              trainNumber: null,
            });
          } else {
            expect(leg).toMatchObject({
              walkingMinutes: null,
              allowancePolicy: 'sk-transfer-allowance-v1',
            });
          }
        }
      }
    }
  });

  it.each([
    ['hankyu', 'sakaisuji'],
    ['kintetsu', 'karasuma'],
    ['keishin', 'tozai'],
    ['hanshin', 'kintetsu'],
  ])('keeps synthetic %s → %s within a single ride', (fromFamily, toFamily) => {
    const input = networkInput(['a', 'border', 'b']);
    const from = line(fromFamily, ['a', 'border'], fromFamily);
    const to = line(toFamily, ['border', 'b'], toFamily);
    input.trackGraph.lines = [from, to];
    input.trackGraph.segments = [segment(from, 'a', 'border'), segment(to, 'border', 'b')];
    const through = {
      ...entity('through', `${fromFamily}-${toFamily}`),
      operatorIds: [from.operatorId, to.operatorId],
      fromRailLineId: from.id,
      toRailLineId: to.id,
      boundaryStationId: testId('station', 'border'),
      serviceDescription: 'Synthetic acceptance fixture',
      notes: null,
    };
    const service = {
      ...pattern('through', ['a', 'border', 'b'], [fromFamily, toFamily], fromFamily),
      throughServiceId: through.id,
    };
    input.serviceGraph.throughServices = [through];
    input.serviceGraph.servicePatterns = [service];
    input.serviceGraph.frequencies = [frequency(service, [0, 5, 10])];
    const result = planRoute(buildRouteNetwork(input), query(station('a'), station('b')));
    expect(result.itineraries).toHaveLength(1);
    expect(result.itineraries[0]).toMatchObject({
      transfers: 0,
      legs: [{ kind: 'ride', throughServiceId: through.id, operatorIds: through.operatorIds }],
    });
  });
});
