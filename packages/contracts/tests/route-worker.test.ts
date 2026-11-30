import { describe, expect, it } from 'vitest';
import {
  createUnpricedItineraryFare,
  makeLocalizedNames,
  parseRouteWorkerRequest,
  parseRouteWorkerResponse,
  ROUTE_WORKER_PROTOCOL_VERSION,
  type RouteWorkerRequest,
  type RouteWorkerResponse,
} from '../src/index.ts';
import {
  fareComponent,
  itinerary,
  itineraryFare,
  routeQuery,
  testItineraryId,
} from './route-fixtures.ts';

// Fictional protocol fixtures, including dates, times, segments and amounts.
const requestId = ' fixture-1 ';
const region = 'kansai';
const protocolVersion = ROUTE_WORKER_PROTOCOL_VERSION;
const networkVersion = 'fixture';
const requests = {
  init: { type: 'init', requestId, protocolVersion, region },
  plan: { type: 'plan', requestId, query: routeQuery() },
  fare: {
    type: 'fare',
    requestId,
    request: {
      itineraryId: testItineraryId,
      travelDate: '2028-02-29',
      ticketType: 'ic_card',
      rides: [
        {
          legId: 'r0',
          operatorIds: ['sk:operator:test:a'],
          railLineIds: ['sk:line:test:a'],
          segmentIds: ['sk:segment:test:a'],
          boardStationId: 'sk:station:test:a',
          alightStationId: 'sk:station:test:b',
          servicePatternId: 'sk:service:test:a',
          serviceCategory: 'fixture',
          throughServiceId: null,
          surcharges: ['a_seat'],
        },
      ],
    },
  },
  quote: {
    type: 'quote',
    requestId,
    request: {
      ...fareComponent().quote.request,
      routePreference: 'pack:test-fixture',
      surchargeType: 'a_seat',
    },
  },
  cancel: { type: 'cancel', requestId, targetRequestId: 'fixture-2' },
} satisfies Record<RouteWorkerRequest['type'], RouteWorkerRequest>;

const responses = {
  ready: { type: 'ready', requestId, protocolVersion, region, networkVersion, buildMs: 1.5 },
  plan: {
    type: 'plan-result',
    requestId,
    result: {
      query: routeQuery(),
      status: 'OK',
      statusReason: 'fixture',
      itineraries: [itinerary({ fare: itineraryFare() })],
      expandedOriginIds: ['sk:station:test:a'],
      expandedDestinationIds: ['sk:station:test:c'],
      networkVersion,
      computeMs: 2.5,
    },
  },
  fare: { type: 'fare-result', requestId, fare: itineraryFare() },
  quote: { type: 'quote-result', requestId, quote: fareComponent().quote },
  cancelled: { type: 'cancelled', requestId },
  error: { type: 'error', requestId, code: 'not-initialized', message: 'fixture' },
} satisfies Record<string, RouteWorkerResponse>;

describe('route worker requests', () => {
  it.each(Object.values(requests))('parses $type from a structured clone', (message) => {
    expect(parseRouteWorkerRequest(structuredClone(message))).toEqual(message);
  });

  it.each([
    { ...requests.init, protocolVersion: 2 },
    { ...requests.cancel, targetRequestId: 2 },
    { ...requests.plan, query: { ...routeQuery(), maxTransfers: 6 } },
    { ...requests.plan, query: { ...routeQuery(), maxItineraries: 13 } },
    {
      ...requests.plan,
      query: { ...routeQuery(), time: { kind: 'arrive_by', date: '2026-02-29', time: '12:30' } },
    },
    {
      ...requests.plan,
      query: { ...routeQuery(), origin: { kind: 'area', areaId: 'sk:station:test:a' } },
    },
    { ...requests.fare, request: { ...requests.fare.request, rides: [{}] } },
    { ...requests.quote, request: { ...requests.quote.request, routePreference: 'fixture' } },
    { ...requests.cancel, extra: () => null },
    null,
  ])('rejects invalid request %#', (message) => {
    expect(parseRouteWorkerRequest(message)).toBeNull();
  });
});

describe('route worker responses', () => {
  it.each(Object.values(responses))('parses $type from a structured clone', (message) => {
    expect(parseRouteWorkerResponse(structuredClone(message))).toEqual(message);
  });

  it('accepts an honest unpriced fare response built from the corresponding request', () => {
    const fare = createUnpricedItineraryFare(requests.fare.request, 'ERROR', 'fixture');
    const message = { ...responses.fare, fare };
    expect(fare).not.toHaveProperty('rides');
    expect(parseRouteWorkerResponse(message)).toEqual(message);
  });

  it.each([
    { ...responses.ready, protocolVersion: 0 },
    { ...responses.ready, buildMs: Number.POSITIVE_INFINITY },
    { ...responses.error, code: 'other' },
    { ...responses.fare, fare: { ...itineraryFare(), totalAmountYen: 301 } },
    { ...responses.quote, quote: { ...fareComponent().quote, status: 'MISSING_DATA' } },
    {
      ...responses.plan,
      result: { ...responses.plan.result, itineraries: [itinerary({ stepFree: true })] },
    },
    {
      ...responses.plan,
      result: {
        ...responses.plan.result,
        itineraries: [itinerary({ fare: { ...itineraryFare(), totalAmountYen: 0 } })],
      },
    },
    { ...responses.cancelled, extra: new Map() },
    { type: 'fare-result', requestId, fare: null },
  ])('rejects invalid response %#', (message) => {
    expect(parseRouteWorkerResponse(message)).toBeNull();
  });

  it('rejects cyclic explainers and hostile accessors without throwing', () => {
    const fare = itineraryFare();
    fare.tree.push({
      id: 'fixture',
      label: makeLocalizedNames(),
      amountYen: null,
      status: 'OK',
      rule: null,
      children: fare.tree,
    });
    expect(parseRouteWorkerResponse({ ...responses.fare, fare })).toBeNull();

    const hostile = {
      get type(): never {
        throw new Error('fixture getter');
      },
    };
    expect(parseRouteWorkerRequest(hostile)).toBeNull();
    expect(parseRouteWorkerResponse(hostile)).toBeNull();
  });
});
