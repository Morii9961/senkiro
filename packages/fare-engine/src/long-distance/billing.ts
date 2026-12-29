import type {
  CityZoneResult,
  FareExplanationStep,
  FareQuoteRequest,
  UnpricedFareQuoteStatus,
} from '@senkiro/contracts';
import { decideCityZones, isInZone } from './city-zones.ts';
import { applyDesignatedSections } from './designated-sections.ts';
import {
  type BillingLeg,
  closesLoopInsideLeg,
  cutAtLoopsAndTurnbacks,
  findRouteIssue,
  indexOnRoute,
  isClosedLoop,
  type LongDistanceLeg,
  type OperatingKmSource,
  operatingKmOf,
  reversedRoute,
  stationsOf,
  sumKm,
  withoutBranchTurnbacks,
} from './route.ts';
import { cite } from './rules.ts';
import {
  CENTRAL_TOKYO_NETWORK,
  placeSet,
  RULE_STATIONS,
  type StationId,
  samePlace,
  TOKYO_ZONE,
} from './stations.ts';
import { isDate, JR_FARE_VERSION } from './version.ts';

export interface LongDistanceFareInput {
  request: FareQuoteRequest;
  /** Date the ticket is bought, `YYYY-MM-DD`: the fare tables follow it, not the travel date. */
  purchaseDate: string;
  /** Every leg in travel order from the requested origin to the requested destination. */
  route: readonly LongDistanceLeg[];
  distances?: OperatingKmSource | undefined;
  /** 学割: the traveller hands in a student discount certificate (Articles 28 and 92). */
  discount?: 'student' | undefined;
}

export type Billing =
  | {
      status: 'OK';
      /** The route the fare is counted over. */
      route: BillingLeg[];
      cityZones: CityZoneResult;
      explanation: FareExplanationStep[];
    }
  | {
      status: UnpricedFareQuoteStatus;
      reason: string;
      explanation: FareExplanationStep[];
      /** Set when the route takes several tickets: the legs of each (Article 68 (4)). */
      tickets?: LongDistanceLeg[][];
    };

type Step =
  | { route: BillingLeg[]; steps: FareExplanationStep[] }
  | { status: UnpricedFareQuoteStatus; reason: string; steps: FareExplanationStep[] };

function isShinkansenTokyoShinagawa({ fromStationId, toStationId, isShinkansen }: BillingLeg) {
  const { 東京, 品川 } = RULE_STATIONS;
  return (
    isShinkansen &&
    ((samePlace(fromStationId, 東京) && samePlace(toStationId, 品川)) ||
      (samePlace(fromStationId, 品川) && samePlace(toStationId, 東京)))
  );
}

/** Stations next to the central Tokyo network, one per line that leaves it. */
const TOKYO_GATES = placeSet([
  RULE_STATIONS.大久保,
  RULE_STATIONS.三河島,
  RULE_STATIONS.川口,
  RULE_STATIONS.北赤羽,
  RULE_STATIONS.亀戸,
  RULE_STATIONS.大井町,
  RULE_STATIONS.西大井,
  RULE_STATIONS.八丁堀,
]);

/** Article 70: a route passing through central Tokyo counts the shortest km inside it. */
function throughCentralTokyo(route: readonly BillingLeg[], source?: OperatingKmSource): Step {
  const isInside = (leg: BillingLeg | undefined) =>
    leg !== undefined &&
    !isShinkansenTokyoShinagawa(leg) &&
    CENTRAL_TOKYO_NETWORK.has(leg.fromStationId) &&
    CENTRAL_TOKYO_NETWORK.has(leg.toStationId);
  const unchanged: Step = { route: [...route], steps: [] };
  const missing = (reason: string): Step => ({
    status: 'MISSING_DATA',
    reason: `The route passes through central Tokyo, where the shortest distance counts. ${reason}`,
    steps: [cite('thickLine', 'WARNING')],
  });
  // The rule is about passing through: a ticket from or to a station inside is not covered.
  const ends = [route[0]?.fromStationId, route.at(-1)?.toStationId];
  if (ends.some((id) => id === undefined || CENTRAL_TOKYO_NETWORK.has(id))) {
    return unchanged;
  }
  const start = route.findIndex(({ fromStationId }) => CENTRAL_TOKYO_NETWORK.has(fromStationId));
  const end = route.findLastIndex(({ toStationId }) => CENTRAL_TOKYO_NETWORK.has(toStationId)) + 1;
  if (start === -1) {
    return unchanged;
  }
  const before = route[start - 1];
  const after = route[end];
  let run = route.slice(start, end);
  // Tokyo–Shinagawa on the Shinkansen lies outside the network (Article 70 (3) and (4)).
  const [head, tail] = [run[0], run.at(-1)];
  const usesTokyoShinagawa = run.some(isShinkansenTokyoShinagawa);
  const lead = head !== undefined && isShinkansenTokyoShinagawa(head) ? [head] : [];
  const trail =
    lead.length === 0 && tail !== undefined && isShinkansenTokyoShinagawa(tail) ? [tail] : [];
  run = run.slice(lead.length, run.length - trail.length);
  const first = run[0];
  const last = run.at(-1);
  if (before === undefined || after === undefined || first === undefined || last === undefined) {
    return unchanged;
  }
  if (!run.every(isInside)) {
    return {
      status: 'UNSUPPORTED',
      reason: 'The route enters central Tokyo more than once; Article 70 is not applied to that.',
      steps: [cite('thickLine', 'WARNING')],
    };
  }
  const outerLegs = [lead.length === 0 ? before : null, trail.length === 0 ? after : null];
  if (
    run.every(({ isShinkansen }) => isShinkansen) &&
    outerLegs.every((x) => !x || x.isShinkansen)
  ) {
    return unchanged;
  }
  const gates = [before.fromStationId, after.toStationId];
  if (gates.some((id) => samePlace(id, RULE_STATIONS.八丁堀))) {
    if (indexOnRoute(route, RULE_STATIONS.蘇我) !== -1) {
      return {
        status: 'UNSUPPORTED',
        reason:
          'Article 70 (2) counts a journey over the Keiyo Line beyond Soga by another route. That case is not implemented.',
        steps: [cite('thickLine', 'WARNING')],
      };
    }
    if (usesTokyoShinagawa) {
      return unchanged;
    }
  }
  const isGate = (leg: BillingLeg, outer: StationId) => leg.isShinkansen || TOKYO_GATES.has(outer);
  if (!isGate(before, before.fromStationId) || !isGate(after, after.toStationId)) {
    return missing('The route has to name the first station outside, such as Okubo or Kameido.');
  }
  const kmBetween = (fromStationId: StationId, toStationId: StationId) => {
    const km = samePlace(fromStationId, toStationId)
      ? 0
      : source?.kmThroughCentralTokyo?.({ fromStationId, toStationId });
    return typeof km === 'number' && km >= 0 ? km : null;
  };
  // The Shinkansen towards Omiya enters the network at Akabane without stopping there.
  const { 赤羽 } = RULE_STATIONS;
  const enters = lead.length === 0 && before.isShinkansen;
  const leaves = trail.length === 0 && after.isShinkansen;
  const fromStationId = enters ? 赤羽 : first.fromStationId;
  const toStationId = leaves ? 赤羽 : last.toStationId;
  const known = kmBetween(fromStationId, toStationId);
  const skippedBefore = enters ? kmBetween(赤羽, first.fromStationId) : 0;
  const skippedAfter = leaves ? kmBetween(last.toStationId, 赤羽) : 0;
  if (known === null || skippedBefore === null || skippedAfter === null) {
    return missing(`No source gives it for ${fromStationId}–${toStationId}.`);
  }
  const less = (leg: BillingLeg, km: number, ends: Partial<BillingLeg>): BillingLeg =>
    leg.operatingKm === null || km === 0
      ? leg
      : { ...leg, ...ends, operatingKm: sumKm([leg.operatingKm, -km]) };
  const actualKm = sumKm([operatingKmOf(run), skippedBefore, skippedAfter]);
  const operatingKm = Math.min(known, actualKm);
  const counted: BillingLeg[] = samePlace(fromStationId, toStationId)
    ? []
    : [
        {
          fromStationId,
          toStationId,
          operatorId: first.operatorId,
          operatingKm,
          isShinkansen: false,
          lineClass: 'trunk',
        },
      ];
  return {
    route: [
      ...route.slice(0, start - 1),
      less(before, skippedBefore, { toStationId: 赤羽 }),
      ...lead,
      ...counted,
      ...trail,
      less(after, skippedAfter, { fromStationId: 赤羽 }),
      ...route.slice(end + 1),
    ],
    steps: [
      cite('thickLine', 'APPLIED', `${operatingKm} km are counted inside central Tokyo.`),
      cite('thickLineDetour'),
    ],
  };
}

/** Articles 88 and 89, for a route whose first station is the one in question. */
function fromOsaka(route: readonly BillingLeg[], source?: OperatingKmSource): Step {
  const origin = route[0]?.fromStationId;
  const destination = route.at(-1)?.toStationId;
  const isAt = (name: keyof typeof RULE_STATIONS) =>
    origin !== undefined && samePlace(origin, RULE_STATIONS[name]);
  const passes = (name: keyof typeof RULE_STATIONS) => indexOnRoute(route, RULE_STATIONS[name]) > 0;
  const rule =
    isAt('新大阪') && passes('姫路')
      ? 'osakaViaHimeji'
      : isAt('北新地') && passes('加島') && passes('尼崎')
        ? 'kitashinchi'
        : null;
  if (rule === null || destination === undefined) {
    return { route: [...route], steps: [] };
  }
  if (isClosedLoop(route)) {
    return {
      status: 'UNSUPPORTED',
      reason: 'A loop from and to this station would be counted from Osaka at both ends.',
      steps: [cite(rule, 'WARNING')],
    };
  }
  const osaka = RULE_STATIONS.大阪;
  const index = indexOnRoute(route, osaka);
  const counted =
    index !== -1
      ? route.slice(index)
      : source?.calculationRoute({
          fromStationId: osaka,
          toStationId: destination,
          along: route,
        });
  if (!counted || findRouteIssue(counted, osaka, destination) !== null) {
    return {
      status: 'MISSING_DATA',
      reason: 'The fare is counted from Osaka, but no source gives the operating km from there.',
      steps: [cite(rule, 'WARNING')],
    };
  }
  return { route: [...counted], steps: [cite(rule)] };
}

/** Article 68 (4) with Article 26: one ticket cannot cover the route. */
function severalTickets(
  route: readonly LongDistanceLeg[],
  explanation: readonly FareExplanationStep[],
): Billing {
  const tickets = cutAtLoopsAndTurnbacks(route);
  const cuts = tickets.slice(0, -1).map((part) => stationsOf(part).at(-1));
  return {
    status: 'NOT_APPLICABLE',
    reason: `One ticket cannot cover this route: it closes a loop, turns back or changes line at ${cuts.join(', ')}. ${tickets.length} tickets are needed.`,
    explanation: [...explanation, cite('ticketPerRoute')],
    ...(tickets.length > 1 ? { tickets } : {}),
  };
}

/** Finds the route the fare is counted over: Articles 26, 68 to 70 and 86 to 89, in that order. */
export function resolveBilling(input: LongDistanceFareInput): Billing {
  const { request, purchaseDate, route, distances } = input;
  const explanation: FareExplanationStep[] = [];
  const refuse = (
    status: UnpricedFareQuoteStatus,
    reason: string,
    steps: FareExplanationStep[] = [],
  ): Billing => ({ status, reason, explanation: [...explanation, ...steps] });

  if (!isDate(request.travelDate) || !isDate(purchaseDate)) {
    return refuse('ERROR', 'Travel and purchase dates must be valid YYYY-MM-DD calendar dates.');
  }
  if (purchaseDate > request.travelDate) {
    return refuse('ERROR', 'The ticket cannot be bought after the day of travel.');
  }
  if (purchaseDate < JR_FARE_VERSION.purchaseFrom) {
    return refuse(
      'STALE_RULE',
      `Fare tables are recorded for purchases from ${JR_FARE_VERSION.purchaseFrom} only.`,
      [cite('revision2026', 'NOT_APPLICABLE')],
    );
  }
  if (request.ticketType !== 'ordinary_paper') {
    return refuse(
      'UNSUPPORTED',
      'Only paper tickets are priced here: the IC card rules of the JR companies were not read.',
    );
  }
  const issue = findRouteIssue(route, request.originStationId, request.destinationStationId);
  if (issue !== null) {
    // A round trip ends where it starts; what it needs is one ticket for each part.
    return issue.status === 'NOT_APPLICABLE' &&
      samePlace(request.originStationId, request.destinationStationId) &&
      cutAtLoopsAndTurnbacks(route).length > 1
      ? severalTickets(route, explanation)
      : refuse(issue.status, issue.reason);
  }
  const { 北千住, 綾瀬 } = RULE_STATIONS;
  const ends = [request.originStationId, request.destinationStationId];
  if ([北千住, 綾瀬].every((station) => ends.some((end) => samePlace(end, station)))) {
    return refuse(
      'NOT_APPLICABLE',
      'JR sells no ticket between Kita-Senju and Ayase; the section is priced by Tokyo Metro.',
      [cite('separateLine', 'APPLIED', 'Article 16-5: Kita-Senju–Ayase is not sold by JR.')],
    );
  }
  explanation.push(cite('throughKm'));

  const oneTicket = withoutBranchTurnbacks<BillingLeg>(route);
  if (oneTicket.length !== route.length) {
    explanation.push(cite('branchTurnback'));
  }
  const designated = applyDesignatedSections(oneTicket);
  for (const { ends: section, operatingKm } of designated.replaced) {
    explanation.push(
      cite('designatedSection', 'APPLIED', `${section.join('–')} counts as ${operatingKm} km.`),
    );
  }
  // With an end in the Tokyo zone the fare may be counted from Tokyo itself, so the zone is
  // decided first; otherwise its distance has to be the one Article 70 gives.
  const countsFromTokyo = ends.some((id) => isInZone(TOKYO_ZONE, id));
  let counted = designated.route;
  if (!countsFromTokyo) {
    const central = throughCentralTokyo(counted, distances);
    if ('status' in central) {
      return refuse(central.status, central.reason, central.steps);
    }
    explanation.push(...central.steps);
    counted = central.route;
  }

  const zones = decideCityZones({ request, route: counted, distances });
  explanation.push(...zones.result.explanation);
  if (zones.billedRoute === null) {
    const { status, statusReason } = zones.result;
    return refuse(status === 'OK' ? 'ERROR' : status, statusReason);
  }

  counted = zones.billedRoute;
  // Inside a zone that applies the way to the central station is free, so only the counted route
  // has to be one that a single ticket can cover.
  const isCountedFromZone = [zones.result.origin, zones.result.destination].some(
    (end) => end?.outcome === 'applied',
  );
  const ticketRoute: readonly BillingLeg[] = isCountedFromZone ? counted : route;
  if (closesLoopInsideLeg(ticketRoute)) {
    return refuse(
      'UNSUPPORTED',
      'The Shinkansen runs past a station the route has been to, so where the ticket ends cannot be told.',
      [cite('ticketPerRoute', 'WARNING')],
    );
  }
  if (cutAtLoopsAndTurnbacks(ticketRoute).length > 1) {
    return severalTickets(route, explanation);
  }
  if (countsFromTokyo) {
    const central = throughCentralTokyo(counted, distances);
    if ('status' in central) {
      return refuse(central.status, central.reason, central.steps);
    }
    explanation.push(...central.steps);
    counted = central.route;
  }

  const outward = fromOsaka(counted, distances);
  if ('status' in outward) {
    return refuse(outward.status, outward.reason, outward.steps);
  }
  const inward = fromOsaka(reversedRoute(outward.route), distances);
  if ('status' in inward) {
    return refuse(inward.status, inward.reason, inward.steps);
  }
  explanation.push(...outward.steps, ...inward.steps);
  return {
    status: 'OK',
    route: reversedRoute(inward.route),
    cityZones: zones.result,
    explanation,
  };
}
