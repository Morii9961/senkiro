import {
  assertCityZoneResult,
  type CityZoneEndpoint,
  type CityZoneResult,
  type FareCityZone,
  type FareExplanationStep,
  type FareQuoteRequest,
  type UnpricedFareQuoteStatus,
} from '@senkiro/contracts';
import {
  type BillingLeg,
  findRouteIssue,
  indexOnRoute,
  JR_OPERATORS,
  jrCompanyOf,
  type OperatingKmSource,
  operatingKmOf,
  reversedRoute,
  stationsOf,
} from './route.ts';
import { cite, provenanceOf } from './rules.ts';
import {
  DESIGNATED_CITY_ZONES,
  placeSet,
  RULE_STATIONS,
  type StationId,
  samePlace,
  YAMANOTE_ZONE,
  YOKOHAMA_SHINKANSEN_ZONE,
} from './stations.ts';
import { JR_FARE_VERSION } from './version.ts';

export interface CityZoneInput {
  request: FareQuoteRequest;
  /** The calculation route from the actual origin to the actual destination. */
  route: readonly BillingLeg[];
  distances?: OperatingKmSource | undefined;
}

export interface CityZoneDecision {
  result: CityZoneResult;
  /**
   * The route the fare is counted over; `null` when no decision was possible. Known without an
   * `OK` result when a zone cannot apply although its exact distance is unknown.
   */
  billedRoute: BillingLeg[] | null;
}

type Side = 'origin' | 'destination';

const placesByZone = new Map(
  [...DESIGNATED_CITY_ZONES, YAMANOTE_ZONE].map(({ zoneTag, stationIds }) => [
    zoneTag,
    placeSet(stationIds),
  ]),
);

export function isInZone({ zoneTag }: Pick<FareCityZone, 'zoneTag'>, stationId: StationId) {
  return placesByZone.get(zoneTag)?.has(stationId) ?? false;
}

export function designatedZoneOf(stationId: StationId): FareCityZone | null {
  return DESIGNATED_CITY_ZONES.find((zone) => isInZone(zone, stationId)) ?? null;
}

/** Turns the route so that it starts at the given side. */
function fromSide(route: readonly BillingLeg[], side: Side): BillingLeg[] {
  return side === 'origin' ? [...route] : reversedRoute(route);
}

/** Yokohama has two central stations: Shin-Yokohama when the Shinkansen is used from there. */
function centralVariant(zone: FareCityZone, outward: readonly BillingLeg[]): FareCityZone {
  if (zone.zoneTag !== YOKOHAMA_SHINKANSEN_ZONE.zoneTag) {
    return zone;
  }
  const exit = outward.find(({ toStationId }) => !isInZone(zone, toStationId));
  return exit?.isShinkansen && samePlace(exit.fromStationId, RULE_STATIONS.新横浜)
    ? YOKOHAMA_SHINKANSEN_ZONE
    : zone;
}

/**
 * Article 86, proviso: the route leaves the zone and passes through it again. A loop that ends in
 * the zone does not pass through it, so its last stations there do not count.
 */
function reentersZone(zone: FareCityZone, outward: readonly BillingLeg[]): boolean {
  let hasLeft = false;
  const stations = stationsOf(outward);
  const lastOutside = stations.findLastIndex((id) => !isInZone(zone, id));
  for (const stationId of stations.slice(0, lastOutside + 1)) {
    if (!isInZone(zone, stationId)) {
      hasLeft = true;
    } else if (hasLeft) {
      return true;
    }
  }
  return false;
}

/** The outward route counted from the zone's central station; `null` when its km are unknown. */
function fromCentral(
  zone: FareCityZone,
  outward: readonly BillingLeg[],
  distances: OperatingKmSource | undefined,
): BillingLeg[] | null {
  const destination = outward.at(-1)?.toStationId;
  if (destination === undefined) {
    return null;
  }
  const index = indexOnRoute(outward, zone.centralStationId);
  // On a loop back into the zone the central station may only be reached at the end.
  const exit = stationsOf(outward).findIndex((id) => !isInZone(zone, id));
  if (index !== -1 && !(isInZone(zone, destination) && index > exit)) {
    return outward.slice(index);
  }
  const route = distances?.calculationRoute({
    fromStationId: zone.centralStationId,
    toStationId: destination,
    along: outward,
  });
  return route && findRouteIssue(route, zone.centralStationId, destination) === null
    ? [...route]
    : null;
}

/**
 * Article 86 (2) and 87 (2): Tokyo–Shinagawa counts as the conventional line, unless the zone is
 * entered or left at Shinagawa on the Shinkansen towards Shin-Yokohama.
 */
function withConventionalTokyoShinagawa(route: readonly BillingLeg[]): BillingLeg[] {
  const isSection = ({ fromStationId: a, toStationId: b, isShinkansen }: BillingLeg) =>
    isShinkansen &&
    ((samePlace(a, RULE_STATIONS.東京) && samePlace(b, RULE_STATIONS.品川)) ||
      (samePlace(a, RULE_STATIONS.品川) && samePlace(b, RULE_STATIONS.東京)));
  const continuesOnShinkansen = route.some(
    (leg) =>
      leg.isShinkansen &&
      jrCompanyOf(leg.operatorId) === 'central' &&
      !isSection(leg) &&
      [leg.fromStationId, leg.toStationId].some((id) => samePlace(id, RULE_STATIONS.品川)),
  );
  return continuesOnShinkansen
    ? [...route]
    : route.map((leg) =>
        isSection(leg)
          ? { ...leg, operatorId: JR_OPERATORS.east, isShinkansen: false, lineClass: 'trunk' }
          : leg,
      );
}

/**
 * No station of a designated city is 50 km of railway away from its central station, and none of
 * the Yamanote zone is 20 km away from Tokyo. A route this much shorter than the limit cannot
 * reach it, even when nobody knows the distance from the central station.
 */
const CITY_RADIUS_KM = 50;
const YAMANOTE_RADIUS_KM = 20;

type EndpointDecision =
  | { endpoint: CityZoneEndpoint; steps: FareExplanationStep[]; rule: FareCityZone | null }
  | {
      endpoint: null;
      reason: string;
      steps: FareExplanationStep[];
      /** The zone does not apply at any distance that is possible for this route. */
      cannotApply: boolean;
    };

function decideEndpoint(
  stationId: StationId,
  outward: readonly BillingLeg[],
  distances: OperatingKmSource | undefined,
): EndpointDecision {
  const steps: FareExplanationStep[] = [];
  const designated = designatedZoneOf(stationId);
  if (designated === null) {
    steps.push(cite('cityZone', 'NOT_APPLICABLE', `${stationId} is in no designated city zone.`));
    return {
      endpoint: {
        stationId,
        outcome: 'not_in_zone',
        zone: null,
        centralStationKm: null,
        billedStationId: stationId,
      },
      steps,
      rule: null,
    };
  }
  const own = (outcome: CityZoneEndpoint['outcome'], zone: FareCityZone, km: number | null) => {
    const { zoneTag, centralStationId, moreThanKm, upToKm } = zone;
    const endpoint: CityZoneEndpoint = {
      stationId,
      outcome,
      zone: { zoneTag, centralStationId, moreThanKm, upToKm },
      centralStationKm: km,
      billedStationId: outcome === 'applied' ? centralStationId : stationId,
    };
    return endpoint;
  };
  const zone = centralVariant(designated, outward);
  const name = zone.names.ja;
  const farEnd = outward.at(-1)?.toStationId;
  if (farEnd !== undefined && stationsOf(outward).every((id) => isInZone(zone, id))) {
    steps.push(cite('cityZone', 'REJECTED', `Both ends lie in ${name}.`));
    return { endpoint: own('same_zone', zone, null), steps, rule: null };
  }

  const yamanote = isInZone(YAMANOTE_ZONE, stationId) ? YAMANOTE_ZONE : null;
  const central = fromCentral(zone, outward, distances);
  const reenters = reentersZone(zone, outward);
  // Neither article applies to a route that comes back through the wider zone, unless only the
  // Yamanote zone could apply; that needs the distance below.
  if (reenters && (yamanote === null || reentersZone(yamanote, outward))) {
    steps.push(
      cite('cityZone', 'REJECTED', `The route leaves ${name} and passes through it again.`),
    );
    return { endpoint: own('route_reenters_zone', zone, null), steps, rule: null };
  }
  if (central === null) {
    const ownKm = operatingKmOf(outward);
    const cannotApply =
      ownKm <=
      (yamanote === null
        ? zone.moreThanKm - CITY_RADIUS_KM
        : yamanote.moreThanKm - YAMANOTE_RADIUS_KM);
    return {
      endpoint: null,
      reason: `No source gives the distance counted from the central station of ${name}.`,
      steps: [
        cannotApply
          ? cite('cityZone', 'REJECTED', `${name}: ${ownKm} km is too short for the zone to apply.`)
          : cite('cityZone', 'WARNING', `The distance from ${zone.centralStationId} is unknown.`),
      ],
      cannotApply,
    };
  }
  const km = operatingKmOf(central);
  if (km > zone.moreThanKm) {
    if (reenters) {
      steps.push(
        cite('cityZone', 'REJECTED', `The route leaves ${name} and passes through it again.`),
      );
      return { endpoint: own('route_reenters_zone', zone, km), steps, rule: null };
    }
    steps.push(
      cite('cityZone', 'APPLIED', `${name}: ${km} km from the central station, more than 200 km.`),
    );
    return { endpoint: own('applied', zone, km), steps, rule: zone };
  }
  steps.push(
    cite('cityZone', 'REJECTED', `${name}: ${km} km from the central station, not over 200 km.`),
  );
  if (yamanote === null) {
    return { endpoint: own('distance_out_of_range', zone, km), steps, rule: null };
  }
  if (km <= yamanote.moreThanKm) {
    steps.push(cite('yamanoteZone', 'REJECTED', `${km} km from Tokyo, not over 100 km.`));
    return { endpoint: own('distance_out_of_range', yamanote, km), steps, rule: null };
  }
  if (reentersZone(yamanote, outward)) {
    steps.push(
      cite('yamanoteZone', 'REJECTED', 'The route leaves the Yamanote zone and returns to it.'),
    );
    return { endpoint: own('route_reenters_zone', yamanote, km), steps, rule: null };
  }
  steps.push(cite('yamanoteZone', 'APPLIED', `${km} km from Tokyo, over 100 and up to 200 km.`));
  return { endpoint: own('applied', yamanote, km), steps, rule: yamanote };
}

/** Decides Articles 86 and 87 for both ends and returns the route the fare is counted over. */
export function decideCityZones({ request, route, distances }: CityZoneInput): CityZoneDecision {
  const refuse = (
    status: UnpricedFareQuoteStatus,
    statusReason: string,
    explanation: FareExplanationStep[],
    billedRoute: BillingLeg[] | null = null,
  ): CityZoneDecision => {
    const result: CityZoneResult = {
      status,
      request,
      statusReason,
      explanation: status === 'ERROR' ? explanation : [cite('throughKm'), ...explanation],
      ruleVersionUsed: JR_FARE_VERSION.id,
      provenance: provenanceOf(explanation),
      origin: null,
      destination: null,
      billedOperatingKm: null,
    };
    assertCityZoneResult(result);
    return { result, billedRoute };
  };
  const { originStationId, destinationStationId } = request;
  const issue = findRouteIssue(route, originStationId, destinationStationId);
  if (issue !== null) {
    return refuse(issue.status, issue.reason, []);
  }

  const origin = decideEndpoint(originStationId, fromSide(route, 'origin'), distances);
  const destination = decideEndpoint(
    destinationStationId,
    fromSide(route, 'destination'),
    distances,
  );
  const explanation = [...origin.steps, ...destination.steps];
  const reasons: string[] = [];
  for (const end of [origin, destination]) {
    if (end.endpoint === null) {
      reasons.push(end.reason);
      if (!end.cannotApply) {
        return refuse('MISSING_DATA', end.reason, explanation);
      }
    }
  }
  const originRule = origin.endpoint === null ? null : origin.rule;
  const destinationRule = destination.endpoint === null ? null : destination.rule;
  const loopRule = originRule ?? destinationRule;
  if (
    loopRule !== null &&
    originRule?.zoneTag !== destinationRule?.zoneTag &&
    [originStationId, destinationStationId].every((id) => isInZone(loopRule, id))
  ) {
    return refuse(
      'UNSUPPORTED',
      `The route starts and ends in ${loopRule.names.ja}, but only one end is far enough from its central station. No article settles that case.`,
      explanation,
    );
  }
  let billed: BillingLeg[] | null = [...route];
  if (originRule !== null) {
    billed = fromCentral(originRule, billed, distances);
  }
  if (billed !== null && destinationRule !== null) {
    const outward = fromCentral(destinationRule, reversedRoute(billed), distances);
    billed = outward && reversedRoute(outward);
  }
  if (billed === null) {
    return refuse(
      'MISSING_DATA',
      'The distance between the central stations is not known.',
      explanation,
    );
  }
  if ([originRule, destinationRule].some((rule) => rule?.centralStationId === RULE_STATIONS.東京)) {
    billed = withConventionalTokyoShinagawa(billed);
  }
  if (origin.endpoint === null || destination.endpoint === null) {
    return refuse('MISSING_DATA', reasons.join(' '), explanation, billed);
  }
  const result: CityZoneResult = {
    status: 'OK',
    request,
    statusReason: 'Decided under Articles 86 and 87.',
    explanation,
    ruleVersionUsed: JR_FARE_VERSION.id,
    provenance: provenanceOf(explanation),
    origin: origin.endpoint,
    destination: destination.endpoint,
    billedOperatingKm: operatingKmOf(billed),
  };
  assertCityZoneResult(result);
  return { result, billedRoute: billed };
}

export function resolveCityZones(input: CityZoneInput): CityZoneResult {
  return decideCityZones(input).result;
}
