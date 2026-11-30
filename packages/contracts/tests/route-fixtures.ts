import type { ItineraryFareComponent, PricedItineraryFare } from '../src/fare.ts';
import { assertHonestFareQuote } from '../src/guards.ts';
import type { SkId } from '../src/ids.ts';
import {
  DEFAULT_ROUTE_QUERY_OPTIONS,
  type RouteItinerary,
  type RouteQuery,
  type RouteRideLeg,
  type RouteTransferLeg,
} from '../src/route.ts';
import { quoteDraft, testProvenance } from './fixtures.ts';

// Fictional contract fixtures, including all service times, headways and yen amounts.
const a = 'sk:station:test:a';
const b = 'sk:station:test:b';
const c = 'sk:station:test:c';
const operatorId = 'sk:operator:test:a';
export const testItineraryId = 'itin-0123abcd';

export function routeQuery(): RouteQuery {
  return {
    ...DEFAULT_ROUTE_QUERY_OPTIONS,
    region: 'kansai',
    origin: { kind: 'station', stationId: a },
    destination: { kind: 'station', stationId: c },
    time: { kind: 'depart_at', date: '2028-02-29', time: '24:35' },
  };
}

export function ride(id: string, board: SkId<'station'>, alight: SkId<'station'>): RouteRideLeg {
  return {
    kind: 'ride',
    id,
    servicePatternId: 'sk:service:test:a',
    serviceCategory: 'fixture',
    tripId: null,
    trainNumber: null,
    operatorIds: [operatorId],
    railLineIds: ['sk:line:test:a'],
    throughServiceId: null,
    boardStationId: board,
    alightStationId: alight,
    stopStationIds: [board, alight],
    segmentIds: ['sk:segment:test:a'],
    departureTime: null,
    arrivalTime: null,
    rideMinutes: 4,
    headway: { min: 10, max: 12 },
    schedulePrecision: 'frequency',
    fareProducts: null,
    provenance: testProvenance,
  };
}

export function transfer(overrides: Partial<RouteTransferLeg> = {}): RouteTransferLeg {
  return {
    kind: 'transfer',
    id: 't0',
    fromStationId: b,
    toStationId: b,
    complexId: 'sk:complex:test:a',
    gateType: 'same_station',
    gatePasses: null,
    levelChanges: null,
    stepFree: null,
    inferredLinkCount: null,
    allowanceMinutes: 2,
    allowanceBasis: 'same-station',
    allowancePolicy: 'sk-transfer-allowance-v1',
    walkingMinutes: null,
    preview: null,
    ...overrides,
  };
}

export function itinerary(overrides: Partial<RouteItinerary> = {}): RouteItinerary {
  return {
    id: testItineraryId,
    originStationId: a,
    destinationStationId: c,
    legs: [ride('r0', a, b), transfer(), ride('r1', b, c)],
    duration: { nature: 'frequency', minMinutes: 10, expectedMinutes: 20, maxMinutes: 34 },
    transfers: 1,
    operatorIds: [operatorId],
    usesShinkansen: false,
    requiresSurcharge: false,
    stepFree: null,
    gatePasses: null,
    schedulePrecision: 'frequency',
    fare: null,
    warnings: [],
    provenance: testProvenance,
    ...overrides,
  };
}

export function fareComponent(quote = quoteDraft()): ItineraryFareComponent {
  assertHonestFareQuote(quote);
  return {
    id: 'base:fixture',
    kind: 'base_fare',
    legIds: ['r0'],
    operatorIds: [operatorId],
    quote,
  };
}

export function itineraryFare(): PricedItineraryFare {
  return {
    itineraryId: testItineraryId,
    travelDate: '2028-02-29',
    ticketType: 'ic_card',
    components: [fareComponent()],
    tree: [],
    disclaimers: ['Fictional fixture.'],
    status: 'OK',
    statusReason: 'fixture',
    totalAmountYen: 300,
  };
}
