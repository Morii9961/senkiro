import {
  assertHonestFareQuote,
  assertHonestItineraryFare,
  type ItineraryFareRide,
  type ServiceFareProducts,
  type SkId,
} from '@senkiro/contracts';
import { TrackGraphIndex } from '@senkiro/domain-core';
import { expect, it } from 'vitest';
import { kansaiTrackGraph } from '../../data-kansai/src/kansai/index.ts';
import {
  calculateFareQuote,
  calculateItineraryFare,
  createFareEngineContext,
} from '../src/index.ts';
import { createKansaiFarePacks } from '../src/packs/kansai/index.ts';
import { type GoldenFareCase, goldenFareCases } from './golden/kansai/cases.ts';

const graph = new TrackGraphIndex(kansaiTrackGraph);
const context = createFareEngineContext(graph, createKansaiFarePacks(graph));
const serviceId = 'sk:service:kansai:golden-fare' satisfies SkId<'service'>;

function pathFor(from: SkId<'station'>, to: SkId<'station'>, stops: SkId<'station'>[] = []) {
  const operators = [graph.getStation(from)?.operatorId, graph.getStation(to)?.operatorId];
  const segments = [from, ...stops, to];
  const steps = segments.slice(1).flatMap((station, i) => {
    const previous = segments[i];
    if (!previous) {
      throw new Error('Missing station for the selected path.');
    }
    const path = graph.findShortestTrackPath(previous, station, {
      operatorFilter: (operator) => operators.includes(operator),
    });
    if (!path) {
      throw new Error(`No real track path: ${previous} → ${station}`);
    }
    return path;
  });
  return graph.resolveSteps(steps, from);
}

function quoteCase(input: GoldenFareCase) {
  const { from, to, travelDate, ticketType, via } = input;
  const quote = calculateFareQuote(
    {
      originStationId: from,
      destinationStationId: to,
      travelDate,
      ticketType,
      ...(via ? { actualSegmentIds: pathFor(from, to, via).segmentIds } : {}),
    },
    context,
  );
  assertHonestFareQuote(quote);
  return { status: quote.status, amount: quote.totalAmountYen };
}

function itineraryCase(input: GoldenFareCase) {
  const {
    from,
    to,
    travelDate,
    ticketType,
    through,
    service,
    surcharges,
    amountRuleId,
    requiredGroups,
    unsupportedRequired,
  } = input;
  const path = pathFor(from, to);
  const ride: ItineraryFareRide = {
    legId: 'r0',
    servicePatternId: serviceId,
    serviceCategory: service ?? '普通',
    throughServiceId: through ?? null,
    boardStationId: from,
    alightStationId: to,
    segmentIds: path.segmentIds,
    operatorIds: path.operatorsInvolved,
    railLineIds: [...new Set(path.legs.map(({ railLineId }) => railLineId))],
    surcharges,
  };
  const products: ServiceFareProducts = {
    required: requiredGroups ?? [],
    optional: surcharges,
    unsupportedRequired: unsupportedRequired ?? [],
  };
  const fare = calculateItineraryFare(
    {
      itineraryId: 'itin-0123abcd',
      rides: [ride],
      travelDate,
      ticketType,
    },
    { ...context, serviceFareProducts: new Map([[serviceId, products]]) },
  );
  assertHonestItineraryFare(fare);
  const item = fare.components
    .flatMap(({ quote }) => quote.breakdown)
    .find(({ notes }) => notes === amountRuleId);
  return {
    status: fare.status,
    amount: fare.status === 'OK' && amountRuleId ? (item?.amountYen ?? null) : fare.totalAmountYen,
  };
}

it.each(goldenFareCases)('$id ($source.url)', (fixture) => {
  const { id, expectedStatus, expectedYen, source } = fixture;
  const result = fixture.through || fixture.service ? itineraryCase(fixture) : quoteCase(fixture);
  expect(result, `${id} — ${source.url}`).toEqual({ status: expectedStatus, amount: expectedYen });
});
