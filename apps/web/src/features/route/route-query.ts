/**
 * Pure helpers between the URL (spec §2.8 / §7.1), the frozen route contracts and the UI:
 * building a `RouteQuery`, deriving and editing seat products, and building the
 * `ItineraryFareRequest` that re-prices an itinerary.
 */
import {
  type AppSearchParams,
  DEFAULT_ROUTE_QUERY_OPTIONS,
  type ItineraryFare,
  type ItineraryFareRequest,
  parseRoutePlaceRef,
  type RouteItinerary,
  type RouteQuery,
  type RouteRideLeg,
  type RouteSortStrategy,
  type RouteTimeConstraint,
  type SurchargeType,
  type TicketType,
} from '@senkiro/contracts';

export type UrlTicket = NonNullable<AppSearchParams['ticket']>;
export type UrlTimeMode = NonNullable<AppSearchParams['timeMode']>;

export function ticketTypeOf(ticket: UrlTicket | undefined): TicketType {
  return ticket === 'paper' ? 'ordinary_paper' : 'ic_card';
}

export function urlTicketOf(ticketType: TicketType): UrlTicket | undefined {
  // `ic` is the default and stays out of the URL.
  return ticketType === 'ordinary_paper' ? 'paper' : undefined;
}

/** Today's date in Japan (`YYYY-MM-DD`), the default travel date. */
export function todayInJapan(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function sortOf(search: Pick<AppSearchParams, 'sort'>): RouteSortStrategy {
  return search.sort ?? DEFAULT_ROUTE_QUERY_OPTIONS.sort;
}

/** Effective time mode: depart / arrive need a time, otherwise «any time». */
export function timeModeOf(search: Pick<AppSearchParams, 'timeMode' | 'time'>): UrlTimeMode {
  const mode = search.timeMode ?? (search.time === undefined ? 'any' : 'depart');
  return mode !== 'any' && search.time === undefined ? 'any' : mode;
}

export function timeConstraintOf(
  search: Pick<AppSearchParams, 'date' | 'time' | 'timeMode'>,
  today: string,
): RouteTimeConstraint {
  const date = search.date ?? today;
  const mode = timeModeOf(search);
  if (mode === 'any' || search.time === undefined) {
    return { kind: 'any_time', date };
  }
  return { kind: mode === 'arrive' ? 'arrive_by' : 'depart_at', date, time: search.time };
}

/**
 * The `RouteQuery` the URL describes, or `null` while `from` / `to` are not both valid
 * place `SkId`s (Phase 1 free-text links stay unplanned until the user picks a place).
 */
export function routeQueryOf(search: AppSearchParams, today: string): RouteQuery | null {
  const origin = search.from === undefined ? null : parseRoutePlaceRef(search.from);
  const destination = search.to === undefined ? null : parseRoutePlaceRef(search.to);
  if (origin === null || destination === null) {
    return null;
  }
  return {
    ...DEFAULT_ROUTE_QUERY_OPTIONS,
    maxItineraries: origin.kind === 'area' || destination.kind === 'area' ? 12 : 8,
    region: search.region,
    origin,
    destination,
    time: timeConstraintOf(search, today),
    sort: sortOf(search),
    ticketType: ticketTypeOf(search.ticket),
  };
}

/** Stable key so an unchanged query is never re-planned. */
export function queryKey(query: RouteQuery | null): string {
  return query === null ? '' : JSON.stringify(query);
}

export function rideLegs(itinerary: RouteItinerary): RouteRideLeg[] {
  return itinerary.legs.filter((leg): leg is RouteRideLeg => leg.kind === 'ride');
}

/** Seat products chosen per ride leg (`legId` → products, never containing `'none'`). */
export type SeatSelection = Readonly<Record<string, readonly SurchargeType[]>>;

/**
 * The products the itinerary's current fare was priced with, read back from its surcharge
 * components (`ItineraryFareComponent.kind === 'surcharge'`).
 */
export function selectionFromFare(
  itinerary: RouteItinerary,
  fare: ItineraryFare | null,
): SeatSelection {
  const out: Record<string, SurchargeType[]> = {};
  for (const leg of rideLegs(itinerary)) {
    out[leg.id] = [];
  }
  for (const component of fare?.components ?? []) {
    const product = component.quote.request.surchargeType;
    if (component.kind !== 'surcharge' || product === undefined || product === 'none') {
      continue;
    }
    for (const legId of component.legIds) {
      const list = out[legId];
      if (list !== undefined && !list.includes(product)) {
        list.push(product);
      }
    }
  }
  return out;
}

/** Choose `product` for one `required` group of a leg (replacing the group's other choice). */
export function chooseRequired(
  selection: SeatSelection,
  legId: string,
  group: readonly SurchargeType[],
  product: SurchargeType,
): SeatSelection {
  const current = (selection[legId] ?? []).filter((item) => !group.includes(item));
  return { ...selection, [legId]: [...current, product] };
}

export function toggleOptional(
  selection: SeatSelection,
  legId: string,
  product: SurchargeType,
  on: boolean,
): SeatSelection {
  const current = (selection[legId] ?? []).filter((item) => item !== product);
  return { ...selection, [legId]: on ? [...current, product] : current };
}

export function sameSelection(a: SeatSelection, b: SeatSelection): boolean {
  const key = (s: SeatSelection) =>
    Object.entries(s)
      .flatMap(([legId, list]) => list.map((item) => `${legId}:${item}`))
      .sort()
      .join('|');
  return key(a) === key(b);
}

export function fareRequestOf(
  itinerary: RouteItinerary,
  selection: SeatSelection,
  travelDate: string,
  ticketType: TicketType,
): ItineraryFareRequest {
  return {
    itineraryId: itinerary.id,
    travelDate,
    ticketType,
    rides: rideLegs(itinerary).map((leg) => ({
      legId: leg.id,
      operatorIds: [...leg.operatorIds],
      railLineIds: [...leg.railLineIds],
      segmentIds: [...leg.segmentIds],
      boardStationId: leg.boardStationId,
      alightStationId: leg.alightStationId,
      servicePatternId: leg.servicePatternId,
      serviceCategory: leg.serviceCategory,
      throughServiceId: leg.throughServiceId,
      surcharges: [...(selection[leg.id] ?? [])],
    })),
  };
}

/** Headline duration: expected (or the minimum when a headway is unknown). */
export function headlineMinutes(itinerary: RouteItinerary): number {
  return itinerary.duration.expectedMinutes ?? itinerary.duration.minMinutes;
}

export function formatHeadway(headway: { min: number; max: number }): string {
  return headway.min === headway.max ? String(headway.min) : `${headway.min}–${headway.max}`;
}
