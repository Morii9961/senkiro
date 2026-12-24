import {
  DEFAULT_ROUTE_QUERY_OPTIONS,
  type PassTripRequest,
  type RouteQuery,
  type SkId,
} from '@senkiro/contracts';
import { type TripEntry, tripRequest } from '../../src/features/passes/trip-store.ts';
import { fareRequestOf, selectionFromFare } from '../../src/features/route/route-query.ts';
import { passEngine } from './engine.ts';

export const station = (id: string): SkId<'station'> => `sk:station:kansai:${id}`;

export function routeQuery(from: string, to: string, date: string): RouteQuery {
  return {
    ...DEFAULT_ROUTE_QUERY_OPTIONS,
    region: 'kansai',
    origin: { kind: 'station', stationId: station(from) },
    destination: { kind: 'station', stationId: station(to) },
    time: { kind: 'any_time', date },
  };
}

export async function osakaToKyoto(date: string): Promise<TripEntry> {
  const { result } = await passEngine.plan(routeQuery('jr-west-osaka', 'jr-west-kyoto', date), {
    kind: 'luggage',
  });
  const [itinerary] = result.itineraries;
  if (itinerary === undefined) {
    throw new Error('no route from Osaka to Kyoto');
  }
  return {
    id: `osaka-kyoto-${date}`,
    date,
    time: null,
    ticketType: 'ic_card',
    source: 'route',
    rides: fareRequestOf(itinerary, selectionFromFare(itinerary, itinerary.fare), date, 'ic_card')
      .rides,
  };
}

export function trip(entries: TripEntry[], passIds: SkId<'pass'>[]): PassTripRequest {
  const request = tripRequest(
    {
      entries,
      conditions: { purchaseDate: null, channel: null, category: 'adult', statements: {} },
    },
    passIds,
    '2026-12-23',
  );
  if (request === null) {
    throw new Error('the trip is empty');
  }
  return request;
}
