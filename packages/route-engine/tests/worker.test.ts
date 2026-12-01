import {
  createUnpricedItineraryFare,
  DEFAULT_ROUTE_QUERY_OPTIONS,
  type FareQuoteRequest,
  type ItineraryFareRequest,
  parseRouteWorkerResponse,
  type RouteWorkerRequest,
  type RouteWorkerResponse,
} from '@senkiro/contracts';
import { describe, expect, it, vi } from 'vitest';
import { buildRouteNetwork, createRouteWorkerHandler } from '../src/index.ts';
import { connect, frequency, line, networkInput, pattern, testId } from './fixtures.ts';

const init = { type: 'init', requestId: 'init', region: 'kansai', protocolVersion: 1 } as const;
const plan: RouteWorkerRequest = {
  type: 'plan',
  requestId: 'plan',
  query: {
    ...DEFAULT_ROUTE_QUERY_OPTIONS,
    region: 'kansai',
    origin: { kind: 'station', stationId: testId('station', 'a') },
    destination: { kind: 'station', stationId: testId('station', 'b') },
    time: { kind: 'any_time', date: '2026-11-30' },
  },
};
const fareRequest: ItineraryFareRequest = {
  itineraryId: 'itin-12345678',
  travelDate: '2026-11-30',
  ticketType: 'ic_card',
  rides: [],
};
const quoteRequest: FareQuoteRequest = {
  originStationId: testId('station', 'a'),
  destinationStationId: testId('station', 'b'),
  travelDate: '2026-11-30',
  ticketType: 'ic_card',
};

function fixture() {
  const input = networkInput(['a', 'b']);
  connect(input, line('rail', ['a', 'b']), [['a', 'b']]);
  const rail = pattern('rail', ['a', 'b']);
  input.serviceGraph.servicePatterns = [rail];
  input.serviceGraph.frequencies = [frequency(rail, [0, 12])];
  return input;
}

function checked(response: RouteWorkerResponse) {
  // The JSON round trip covers the same data shapes as the Worker message boundary.
  expect(parseRouteWorkerResponse(JSON.parse(JSON.stringify(response)))).toEqual(response);
  return response;
}

describe('route Worker handler', () => {
  it('validates requests and supports ready, plan, fare and quote responses', async () => {
    const fareCalculator = vi.fn((request: ItineraryFareRequest) =>
      createUnpricedItineraryFare(request, 'MISSING_DATA', 'Synthetic fixture'),
    );
    const loadNetwork = vi.fn(async () => buildRouteNetwork(fixture()));
    const handler = createRouteWorkerHandler({ loadNetwork, fareCalculator });
    expect(checked(await handler(plan))).toMatchObject({ type: 'error', code: 'not-initialized' });
    expect(checked(await handler({ ...init, protocolVersion: 2 }))).toMatchObject({
      type: 'error',
      code: 'protocol-mismatch',
      requestId: 'init',
    });
    expect(checked(await handler({ type: 'plan', requestId: 'bad' }))).toMatchObject({
      type: 'error',
      code: 'invalid-message',
      requestId: 'bad',
    });
    expect(checked(await handler(null))).toMatchObject({
      type: 'error',
      code: 'invalid-message',
      requestId: '',
    });
    expect(checked(await handler({ ...init, region: 'kanto' }))).toMatchObject({
      type: 'error',
      code: 'unsupported-region',
    });
    expect(loadNetwork).not.toHaveBeenCalled();
    expect(checked(await handler(init))).toMatchObject({
      type: 'ready',
      requestId: 'init',
      protocolVersion: 1,
      region: 'kansai',
    });
    expect(checked(await handler(plan))).toMatchObject({
      type: 'plan-result',
      requestId: 'plan',
      result: {
        status: 'OK',
        itineraries: [{ fare: { totalAmountYen: null }, legs: [{ departureTime: null }] }],
      },
    });
    expect(
      checked(await handler({ ...plan, query: { ...plan.query, region: 'kanto' } })),
    ).toMatchObject({
      type: 'plan-result',
      result: { status: 'UNSUPPORTED_REGION' },
    });
    expect(
      checked(await handler({ type: 'fare', requestId: 'fare', request: fareRequest })),
    ).toMatchObject({
      type: 'fare-result',
      requestId: 'fare',
      fare: { status: 'MISSING_DATA', totalAmountYen: null },
    });
    expect(fareCalculator).toHaveBeenCalledWith(fareRequest);
    expect(
      checked(await handler({ type: 'quote', requestId: 'quote', request: quoteRequest })),
    ).toMatchObject({
      type: 'quote-result',
      requestId: 'quote',
      quote: { status: 'UNSUPPORTED', totalAmountYen: null },
    });
  });

  it('returns cancelled once for both requests and leaves cancelled init state uninstalled', async () => {
    let finish: (value: ReturnType<typeof fixture>) => void = () => {};
    const loadNetwork = vi.fn(
      () =>
        new Promise<ReturnType<typeof fixture>>((resolve) => {
          finish = resolve;
        }),
    );
    const handler = createRouteWorkerHandler({ loadNetwork });
    const response = handler(init);
    await Promise.resolve();
    expect(loadNetwork).toHaveBeenCalledOnce();
    expect(await handler({ type: 'cancel', requestId: 'cancel', targetRequestId: 'init' })).toEqual(
      {
        type: 'cancelled',
        requestId: 'cancel',
      },
    );
    expect(await response).toEqual({ type: 'cancelled', requestId: 'init' });
    finish(fixture());
    await Promise.resolve();
    expect(await handler(plan)).toMatchObject({ type: 'error', code: 'not-initialized' });
  });

  it('can cancel a pending plan and contains a calculator failure', async () => {
    const quoteCalculator = vi.fn(async () => {
      throw new Error('Fixture failure');
    });
    const handler = createRouteWorkerHandler({ loadNetwork: fixture, quoteCalculator });
    await handler(init);
    const pending = handler(plan);
    await handler({ type: 'cancel', requestId: 'cancel-plan', targetRequestId: 'plan' });
    expect(await pending).toEqual({ type: 'cancelled', requestId: 'plan' });
    expect(
      checked(await handler({ type: 'quote', requestId: 'quote', request: quoteRequest })),
    ).toMatchObject({
      type: 'error',
      requestId: 'quote',
      code: 'internal',
    });
    expect(quoteCalculator).toHaveBeenCalledWith(quoteRequest);
    expect(await handler(plan)).toMatchObject({ type: 'plan-result' });
  });
});
