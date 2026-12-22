import {
  assertStopoverResult,
  type FareExplanationStep,
  type StopoverRefusal,
  type StopoverResult,
  type StopoverStation,
} from '@senkiro/contracts';
import { type LongDistanceFareInput, resolveBilling } from './billing.ts';
import { isInZone } from './city-zones.ts';
import { applyDesignatedSections } from './designated-sections.ts';
import { indexOnRoute, operatingKmOf } from './route.ts';
import { cite, provenanceOf } from './rules.ts';
import { CENTRAL_TOKYO_NETWORK, RULE_STATIONS, type StationId, samePlace } from './stations.ts';
import { suburbanAreaOf, validityDaysFor } from './validity.ts';
import { JR_FARE_VERSION } from './version.ts';

export interface StopoverInput extends LongDistanceFareInput {
  /** Stations the traveller wants to leave and enter again, each on the route. */
  stopoverStationIds?: readonly StationId[];
  /** The ticket is used together with another one on this journey (Articles 157 and 158). */
  isUsedWithOtherTickets?: boolean;
}

/**
 * Changes on foot that the zones of Osaka and Kobe allow on the same day although the ticket has
 * no stopover (JR西日本「きっぷのルール」 p. 44).
 */
const WALKING_CHANGES: readonly StationId[] = [
  RULE_STATIONS.大阪,
  RULE_STATIONS.北新地,
  RULE_STATIONS.三ノ宮,
  RULE_STATIONS.元町,
  RULE_STATIONS.神戸,
  RULE_STATIONS.新長田,
  RULE_STATIONS.新神戸,
];

/** Decides Articles 154 and 156 for one ticket and for each station asked about. */
export function resolveStopover(input: StopoverInput): StopoverResult {
  const { request, route, stopoverStationIds = [], isUsedWithOtherTickets = false } = input;
  const billing = resolveBilling(input);
  const explanation: FareExplanationStep[] = [...billing.explanation];
  if (billing.status !== 'OK') {
    if (billing.status !== 'ERROR' && explanation.length === 0) {
      explanation.push(cite('stopover', 'NOT_APPLICABLE'));
    }
    const result: StopoverResult = {
      status: billing.status,
      request,
      statusReason: billing.reason,
      explanation,
      ruleVersionUsed: JR_FARE_VERSION.id,
      provenance: provenanceOf(explanation),
      stopoverAllowed: null,
      refusal: null,
      validityDays: null,
      stations: [],
    };
    assertStopoverResult(result, stopoverStationIds);
    return result;
  }

  const km = operatingKmOf(billing.route);
  const area = suburbanAreaOf(route);
  const refusal: StopoverRefusal | null =
    area !== null ? 'within_suburban_area' : km <= 100 ? 'distance_too_short' : null;
  const validityDays = validityDaysFor(km, area !== null);
  explanation.push(
    cite(
      'validity',
      'APPLIED',
      `${km} km${area === null ? '' : ` inside ${area}`}: ${validityDays} day(s).`,
    ),
    refusal === null
      ? cite('stopover')
      : cite(
          'stopover',
          'REJECTED',
          `No stopover: ${km} km${area === null ? '' : ` inside ${area}`}.`,
        ),
  );

  const { origin, destination } = billing.cityZones;
  const ticketZones = [origin, destination].flatMap((end) =>
    end?.outcome === 'applied' && end.zone !== null ? [end.zone] : [],
  );
  const { replaced } = applyDesignatedSections(route);
  const ends = [request.originStationId, request.destinationStationId];
  const stationRefusal = (stationId: StationId): StopoverRefusal | null => {
    if (refusal !== null) {
      return refusal;
    }
    if (ticketZones.some((zone) => isInZone(zone, stationId))) {
      return 'within_ticket_zone';
    }
    if (indexOnRoute(route, stationId) === -1) {
      return 'station_not_on_route';
    }
    if (ends.some((end) => samePlace(end, stationId))) {
      return 'other_rule';
    }
    return isUsedWithOtherTickets && replaced.some(({ alternative }) => alternative.has(stationId))
      ? 'other_rule'
      : null;
  };
  const stations = stopoverStationIds.map((stationId): StopoverStation => {
    const reason = stationRefusal(stationId);
    if (reason === 'within_ticket_zone') {
      explanation.push(
        cite('zoneTicketUse', 'APPLIED', `${stationId} lies in the zone printed on the ticket.`),
      );
    } else if (reason === 'other_rule') {
      explanation.push(
        cite(
          'alternativeRoute',
          'REJECTED',
          `${stationId}: the ticket starts or ends there, or it lies on the alternative route of tickets used together.`,
        ),
      );
    } else if (reason === 'station_not_on_route') {
      explanation.push(
        cite(
          'stopover',
          'WARNING',
          `${stationId} is not on the route given. If a parallel line runs through it, ask with the route over that line.`,
        ),
      );
    }
    if (
      reason === null &&
      CENTRAL_TOKYO_NETWORK.has(stationId) &&
      ends.some((end) => CENTRAL_TOKYO_NETWORK.has(end))
    ) {
      explanation.push(
        cite(
          'thickLineDetour',
          'WARNING',
          `${stationId}: only on the route printed on the ticket, not on a detour.`,
        ),
      );
    }
    if (reason !== null && WALKING_CHANGES.some((id) => samePlace(id, stationId))) {
      explanation.push(
        cite(
          'stopover',
          'WARNING',
          `${stationId}: leaving to change on foot the same day can still be allowed (Osaka–Kitashinchi, and in Kobe with the Shinkansen).`,
        ),
      );
    }
    return { stationId, allowed: reason === null, refusal: reason };
  });
  const result: StopoverResult = {
    status: 'OK',
    request,
    statusReason: 'Decided under Articles 154 and 156.',
    explanation,
    ruleVersionUsed: JR_FARE_VERSION.id,
    provenance: provenanceOf(explanation),
    stopoverAllowed: refusal === null,
    refusal,
    validityDays,
    stations,
  };
  assertStopoverResult(result, stopoverStationIds);
  return result;
}
