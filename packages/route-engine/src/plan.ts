import {
  type RouteItinerary,
  type RoutePlaceRef,
  type RoutePlanResult,
  type RouteQuery,
  type SkId,
  serviceTimeToMinutes,
} from '@senkiro/contracts';
import { serviceDate } from './calendar.ts';
import { type FareCalculator, type ResolveFareProducts, toItinerary } from './itinerary.ts';
import type { RouteNetwork } from './network.ts';
import { compareByPreference, type RoutePreference } from './preference.ts';
import { type Arrival, activeRuns, searchRoutes, stepFreeRank } from './search.ts';

export interface RoutePlanOptions {
  /**
   * Ranks by what matters to this traveller instead of `query.sort`, and keeps the itineraries
   * that are better in that respect although a faster one exists.
   */
  preference?: RoutePreference;
  fareCalculator?: FareCalculator;
  resolveFareProducts?: ResolveFareProducts;
}

function expand(network: RouteNetwork, place: RoutePlaceRef): SkId<'station'>[] {
  const ids =
    place.kind === 'station'
      ? [place.stationId]
      : place.kind === 'complex'
        ? network.complexes.get(place.complexId)?.stationIds
        : network.areas.get(place.areaId)?.members.map((member) => member.stationId);
  return [...new Set(ids?.filter((id) => network.stationIndex.has(id)))];
}

function timeRank(value: number | null) {
  return value ?? Number.POSITIVE_INFINITY;
}

function dominates(
  a: Arrival,
  b: Arrival,
  query: RouteQuery,
  preference: RoutePreference | undefined,
): boolean {
  const aExpected = timeRank(a.frequency ? a.expected : a.latest);
  const bExpected = timeRank(b.frequency ? b.expected : b.latest);
  const usesAccess = query.sort === 'step_free' || preference?.kind === 'luggage';
  const aAccess = usesAccess ? stepFreeRank(a.stepFree) : 0;
  const bAccess = usesAccess ? stepFreeRank(b.stepFree) : 0;
  return (
    aExpected <= bExpected &&
    a.rides <= b.rides &&
    Number(a.requiresSurcharge) <= Number(b.requiresSurcharge) &&
    aAccess <= bAccess &&
    a.extraRides <= b.extraRides &&
    (aExpected < bExpected ||
      a.rides < b.rides ||
      a.requiresSurcharge !== b.requiresSurcharge ||
      aAccess < bAccess ||
      a.extraRides < b.extraRides)
  );
}

function compare(query: RouteQuery, hasFare: boolean, preference: RoutePreference | undefined) {
  return (a: RouteItinerary, b: RouteItinerary): number => {
    const transfers = a.transfers - b.transfers;
    const time = timeRank(a.duration.expectedMinutes) - timeRank(b.duration.expectedMinutes);
    const min = a.duration.minMinutes - b.duration.minMinutes;
    const fare =
      timeRank(a.fare?.totalAmountYen ?? null) - timeRank(b.fare?.totalAmountYen ?? null);
    const fallback = time || min || transfers || fare || a.id.localeCompare(b.id);
    if (preference !== undefined) {
      return compareByPreference(preference, a, b) || fallback;
    }
    if (query.sort === 'step_free') {
      return stepFreeRank(a.stepFree) - stepFreeRank(b.stepFree) || transfers || fallback;
    }
    if (query.sort === 'cheapest' && hasFare) {
      return fare || fallback;
    }
    return query.sort === 'fewest_transfers' ? transfers || fallback : fallback;
  };
}

export function planRoute(
  network: RouteNetwork,
  query: RouteQuery,
  options: RoutePlanOptions = {},
): RoutePlanResult {
  const started = Date.now();
  let expandedOriginIds: SkId<'station'>[] = [];
  let expandedDestinationIds: SkId<'station'>[] = [];
  const result = (
    status: RoutePlanResult['status'],
    statusReason: string,
    itineraries: RouteItinerary[] = [],
  ): RoutePlanResult => ({
    query,
    status,
    statusReason,
    itineraries,
    expandedOriginIds,
    expandedDestinationIds,
    networkVersion: network.networkVersion,
    computeMs: Date.now() - started,
  });
  if (query.region !== 'kansai' || network.region !== query.region) {
    return result('UNSUPPORTED_REGION', 'Phase 2 route planning supports Kansai.');
  }
  const minute = query.time.kind === 'any_time' ? 12 * 60 : serviceTimeToMinutes(query.time.time);
  if (
    serviceDate(query.time.date) === null ||
    minute === null ||
    (query.time.kind !== 'any_time' && query.time.time.length !== 5) ||
    !Number.isInteger(query.maxTransfers) ||
    query.maxTransfers < 0 ||
    query.maxTransfers > 5 ||
    !Number.isInteger(query.maxItineraries) ||
    query.maxItineraries < 1 ||
    query.maxItineraries > 12
  ) {
    return result('INVALID_QUERY', 'The service date, time or route limits are invalid.');
  }
  if (network.stationIndex.size === 0) {
    return result('MISSING_DATA', 'No station data is available for this region.');
  }
  expandedOriginIds = expand(network, query.origin);
  expandedDestinationIds = expand(network, query.destination);
  if (expandedOriginIds.length === 0 || expandedDestinationIds.length === 0) {
    return result('INVALID_QUERY', 'An endpoint contains no stations in the loaded network.');
  }
  const reverse = query.time.kind === 'arrive_by';
  const toStationIndexes = (ids: SkId<'station'>[]) =>
    ids.map((id) => network.stationIndex.get(id) ?? -1);
  const starts = toStationIndexes(reverse ? expandedDestinationIds : expandedOriginIds);
  const targets = new Set(toStationIndexes(reverse ? expandedOriginIds : expandedDestinationIds));
  const enabled = activeRuns(network, query, minute);

  const { preference } = options;
  const needsExtraTicket = preference?.kind === 'pass' ? preference.needsExtraTicket : undefined;

  const itineraries = new Map<string, RouteItinerary>();
  for (const start of starts) {
    const byTarget = new Map<number, Arrival[]>();
    const arrivals = searchRoutes(
      network,
      query,
      minute,
      start,
      targets,
      enabled,
      needsExtraTicket,
    );
    for (const found of arrivals) {
      const group = byTarget.get(found.station) ?? [];
      if (!group.some((other) => dominates(other, found, query, preference))) {
        byTarget.set(
          found.station,
          group.filter((other) => !dominates(found, other, query, preference)).concat(found),
        );
      }
    }
    for (const found of byTarget.values()) {
      for (const candidate of found) {
        const itinerary = toItinerary(
          network,
          query,
          candidate,
          options.fareCalculator,
          options.resolveFareProducts,
        );
        if (itinerary !== null && !itineraries.has(itinerary.id)) {
          itineraries.set(itinerary.id, itinerary);
        }
      }
    }
  }

  const sorter = compare(query, options.fareCalculator !== undefined, preference);
  const ranked = [...itineraries.values()].sort(sorter);
  const selected = new Set<RouteItinerary>();
  const origins = new Set<SkId<'station'>>();
  for (const itinerary of ranked) {
    if (!origins.has(itinerary.originStationId)) {
      selected.add(itinerary);
      origins.add(itinerary.originStationId);
    }
  }
  for (const itinerary of ranked) {
    if (selected.size >= query.maxItineraries) {
      break;
    }
    selected.add(itinerary);
  }

  const degraded =
    preference === undefined && query.sort === 'cheapest' && options.fareCalculator === undefined;
  if (ranked.length === 0) {
    return result('NO_ROUTE', 'No route meets the query constraints.');
  }
  return result(
    'OK',
    degraded ? 'No fare calculator was supplied. Results are sorted by fastest.' : 'Routes found.',
    [...selected].sort(sorter).slice(0, query.maxItineraries),
  );
}
