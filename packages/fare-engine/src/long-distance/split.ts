import {
  assertSplitTicketResult,
  type FareExplanationStep,
  findSplitRouteRefusals,
  type SkId,
  type SplitTicketPart,
  type SplitTicketRefusal,
  type SplitTicketResult,
  type UnpricedFareQuoteStatus,
} from '@senkiro/contracts';
import { quoteLongDistanceFare } from './base-fare.ts';
import type { LongDistanceFareInput } from './billing.ts';
import { resolveCityZones } from './city-zones.ts';
import { applyDesignatedSections } from './designated-sections.ts';
import { indexOnRoute, type LongDistanceLeg, stationsOf } from './route.ts';
import { cite, provenanceOf } from './rules.ts';
import { decideParallelRide, type ParallelRide } from './same-line.ts';
import { type StationId, samePlace } from './stations.ts';
import { JR_FARE_VERSION } from './version.ts';

export type SplitTicketRoutePart = Omit<SplitTicketPart, 'quote'>;

export interface SplitTicketInput extends LongDistanceFareInput {
  /** The tickets to compare with the through ticket, in travel order. */
  parts: readonly SplitTicketRoutePart[];
  /** Stretches actually ridden on the line parallel to the one the tickets name. */
  parallelRides?: readonly ParallelRide[];
}

/** The parts of a route cut at stations between its ends; `null` if one of them is not there. */
export function splitRouteAt(
  route: readonly LongDistanceLeg[],
  stationIds: readonly StationId[],
): SplitTicketRoutePart[] | null {
  const cuts = stationIds.map((id) => indexOnRoute(route, id));
  if (cuts.some((index) => index <= 0 || index >= route.length)) {
    return null;
  }
  const bounds = [0, ...[...new Set(cuts)].sort((a, b) => a - b), route.length];
  const stations = stationsOf(route);
  return bounds.slice(1).map((end, index) => {
    const start = bounds[index] ?? 0;
    return {
      originStationId: stations[start] as StationId,
      destinationStationId: stations[end] as StationId,
      segmentIds: route.slice(start, end).map(({ segmentId }) => segmentId),
    };
  });
}

/** Legs of each part, taken from the route in order; empty when a segment is not on the route. */
function legsOfParts(
  route: readonly LongDistanceLeg[],
  parts: readonly SplitTicketRoutePart[],
): LongDistanceLeg[][] {
  let position = 0;
  return parts.map(({ segmentIds }) => {
    const find = (segmentId: SkId<'segment'>, from: number) =>
      route.findIndex((leg, index) => index >= from && leg.segmentId === segmentId);
    const legs: LongDistanceLeg[] = [];
    for (const segmentId of segmentIds) {
      const index = find(segmentId, position);
      const leg = route[index];
      if (leg === undefined) {
        return [];
      }
      legs.push(leg);
      position = index + 1;
    }
    return legs;
  });
}

/**
 * Checks and prices several tickets for one journey. Every ticket is judged on its own: zones,
 * validity and stopovers never use the distance of the whole journey.
 */
export function quoteSplitTickets(input: SplitTicketInput): SplitTicketResult {
  const { request, route, parts, parallelRides = [] } = input;
  const segmentIds = route.map(({ segmentId }) => segmentId);
  const throughTicket = quoteLongDistanceFare(input);
  const explanation: FareExplanationStep[] = [
    cite('splitBasis'),
    cite(
      'splitBasis',
      'WARNING',
      'No published article says whether the train has to stop at the station where the tickets meet. This is not settled, not a permission.',
    ),
    cite(
      'splitBasis',
      'WARNING',
      'No published article says whether the express charge of one train may be split. It is quoted separately and assumed to stay in one piece.',
    ),
  ];
  const refusals: SplitTicketRefusal[] = findSplitRouteRefusals(request, segmentIds, parts);

  const partLegs = legsOfParts(route, parts);
  const quoted = parts.map((part, index): SplitTicketPart => {
    const legs = partLegs[index] ?? [];
    const { originStationId, destinationStationId } = part;
    return {
      ...part,
      segmentIds: [...part.segmentIds],
      quote: quoteLongDistanceFare({
        ...input,
        route: legs,
        request: { ...request, originStationId, destinationStationId },
      }),
    };
  });
  for (const [partIndex, { destinationStationId }] of parts.slice(0, -1).entries()) {
    const end = partLegs[partIndex]?.at(-1)?.toStationId;
    if (end === undefined || !samePlace(end, destinationStationId)) {
      refusals.push({
        code: 'split_point_not_a_station_on_route',
        partIndex,
        message: `${destinationStationId} is not a station where this route can be divided`,
      });
    }
  }
  if (request.ticketType !== 'ordinary_paper') {
    refusals.push({
      code: 'ticket_type_not_supported',
      partIndex: null,
      message: 'the rules for IC cards and for mixing them with paper tickets were not read',
    });
  }
  for (const ride of parallelRides) {
    const { allowed, step } = decideParallelRide(partLegs, ride);
    explanation.push(step);
    if (!allowed) {
      refusals.push({ code: 'forbidden_by_rule', partIndex: null, message: step.reason });
    }
  }

  for (const [index, legs] of partLegs.entries()) {
    const part = parts[index];
    if (part === undefined || legs.length === 0) {
      continue;
    }
    for (const { ends } of applyDesignatedSections(legs).replaced) {
      explanation.push(
        cite(
          'alternativeRoute',
          'WARNING',
          `${ends.join('–')}: no stopover on the alternative route.`,
        ),
      );
    }
    const zones = resolveCityZones({
      request: {
        ...request,
        originStationId: part.originStationId,
        destinationStationId: part.destinationStationId,
      },
      route: legs,
      distances: input.distances,
    });
    const isMeetingPointInZone =
      (index > 0 && zones.origin?.outcome === 'applied') ||
      (index < parts.length - 1 && zones.destination?.outcome === 'applied');
    if (isMeetingPointInZone) {
      explanation.push(
        cite(
          'zoneTicketUse',
          'WARNING',
          'Tickets meet inside a city zone: leaving the station there ends the zone ticket, so change without leaving.',
        ),
      );
    }
  }

  const common = {
    request,
    explanation,
    ruleVersionUsed: JR_FARE_VERSION.id,
    provenance: provenanceOf(explanation),
    segmentIds,
    throughTicket,
    parts: quoted,
  };
  const unpriced = quoted.flatMap(({ quote }, partIndex) =>
    quote.status === 'OK' ? [] : [{ partIndex, quote }],
  );
  let status: UnpricedFareQuoteStatus | null = null;
  if (refusals.length > 0) {
    status = refusals.every(({ code }) => code === 'ticket_type_not_supported')
      ? 'UNSUPPORTED'
      : 'NOT_APPLICABLE';
  } else {
    status = unpriced[0]?.quote.status ?? null;
    for (const { partIndex, quote } of unpriced) {
      refusals.push({ code: 'part_not_priced', partIndex, message: quote.statusReason });
    }
  }
  const [first, ...others] = refusals;
  let result: SplitTicketResult;
  if (status !== null && first !== undefined) {
    result = {
      ...common,
      status,
      statusReason: refusals.map(({ message }) => message).join('; '),
      totalAmountYen: null,
      savingYen: null,
      refusals: [first, ...others],
    };
  } else {
    const totalAmountYen = quoted.reduce((sum, { quote }) => sum + (quote.totalAmountYen ?? 0), 0);
    result = {
      ...common,
      status: 'OK',
      statusReason: 'Every ticket is valid on its own and together they cover the route.',
      totalAmountYen,
      savingYen:
        throughTicket.status === 'OK' ? throughTicket.totalAmountYen - totalAmountYen : null,
      refusals: [],
    };
  }
  assertSplitTicketResult(result);
  return result;
}
