import { expect, it } from 'vitest';
import { parseRouteWorkerRequest, type RouteWorkerRequest } from '../src/index.ts';
import { quoteDraft } from './fixtures.ts';
import { testItineraryId } from './route-fixtures.ts';

const surchargeTypes = ['hinotori_regular', 'hinotori_premium', 'hinotori'] as const;
const requestId = 'hinotori-quote';
const { originStationId, destinationStationId, travelDate, ticketType } = quoteDraft().request;

it.each(surchargeTypes)('preserves %s in a standalone Worker quote request', (surchargeType) => {
  const message = {
    type: 'quote',
    requestId,
    request: { originStationId, destinationStationId, travelDate, ticketType, surchargeType },
  } satisfies RouteWorkerRequest;

  expect(parseRouteWorkerRequest(structuredClone(message))).toEqual(message);
});

it.each(surchargeTypes)('preserves %s in an itinerary Worker fare request', (surchargeType) => {
  const message = {
    type: 'fare',
    requestId,
    request: {
      itineraryId: testItineraryId,
      travelDate,
      ticketType,
      rides: [
        {
          legId: 'r0',
          operatorIds: ['sk:operator:test:a'],
          railLineIds: ['sk:line:test:a'],
          segmentIds: ['sk:segment:test:a'],
          boardStationId: originStationId,
          alightStationId: destinationStationId,
          servicePatternId: 'sk:service:test:a',
          serviceCategory: 'fixture',
          throughServiceId: null,
          surcharges: ['kintetsu_limited_express', surchargeType],
        },
      ],
    },
  } satisfies RouteWorkerRequest;

  expect(parseRouteWorkerRequest(structuredClone(message))).toEqual(message);
});
