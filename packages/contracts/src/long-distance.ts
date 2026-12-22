/**
 * Long-distance JR fare contract (v1.3, P4-W0-S1): designated city zones, stopovers with
 * validity, and split tickets. Every result uses the six `FareQuoteStatus` values. `OK` means
 * "decided", so "the zone does not apply" is an `OK` result; any other status means that no
 * decision could be made and carries no decision fields.
 */
import type { Provenance } from './base.ts';
import { citationIssues, isBlank } from './checks.ts';
import { ContractViolationError } from './errors.ts';
import {
  assertHonestFareQuote,
  FARE_QUOTE_STATUSES,
  type FareExplanationStep,
  type FareQuote,
  type FareQuoteRequest,
  type FareQuoteStatus,
  type UnpricedFareQuoteStatus,
} from './fare.ts';
import type { SkId } from './ids.ts';
import type { LocalizedNames } from './locale.ts';

interface LongDistanceCommon {
  request: FareQuoteRequest;
  /** For a non-`OK` status, why no decision was possible. */
  statusReason: string;
  /**
   * Rules examined, applied or rejected, each with its article and official address. Empty only
   * for `ERROR`, where the input was unusable before any rule was read.
   */
  explanation: FareExplanationStep[];
  ruleVersionUsed: string | null;
  provenance: Provenance;
}

function commonIssues({
  status,
  statusReason,
  explanation,
}: LongDistanceCommon & { status: FareQuoteStatus }): string[] {
  const issues: string[] = [];
  if (!FARE_QUOTE_STATUSES.includes(status)) {
    issues.push(`unknown status ${JSON.stringify(status)}`);
  }
  if (status !== 'OK' && isBlank(statusReason)) {
    issues.push(`status ${status} must state a statusReason`);
  }
  if (status !== 'ERROR' || explanation.length > 0) {
    issues.push(...citationIssues(explanation, 'result'));
  }
  return issues;
}

function requireHonest(issues: readonly string[]): void {
  if (issues.length > 0) {
    throw new ContractViolationError('DISHONEST_LONG_DISTANCE_RESULT', issues);
  }
}

function isPositiveKm(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

// ---------------------------------------------------------------------------
// Designated city zones (特定都区市内) and the Yamanote loop zone (山手線内)
// ---------------------------------------------------------------------------

export interface FareCityZone {
  /** Also the tag of member stations in `Station.fareZoneTags`, e.g. `city-zone:osaka`. */
  zoneTag: string;
  kind: 'designated_city' | 'yamanote_loop';
  names: LocalizedNames;
  centralStationId: SkId<'station'>;
  stationIds: SkId<'station'>[];
  /** The zone applies above this distance from its central station… */
  moreThanKm: number;
  /** …and up to this one; `null` = no upper limit. */
  upToKm: number | null;
  articleRef: string;
  officialUrl: string;
  provenance: Provenance;
  validFrom: string | null;
  validTo: string | null;
}

export const CITY_ZONE_OUTCOMES = [
  /** The fare is counted from or to the zone's central station. */
  'applied',
  'not_in_zone',
  /** Both ends lie in one zone. */
  'same_zone',
  'distance_out_of_range',
  /** The route leaves the zone and passes through it again. */
  'route_reenters_zone',
] as const;
export type CityZoneOutcome = (typeof CITY_ZONE_OUTCOMES)[number];

export interface CityZoneEndpoint {
  stationId: SkId<'station'>;
  outcome: CityZoneOutcome;
  /** The zone examined; `null` only for `not_in_zone`. */
  zone: Pick<FareCityZone, 'zoneTag' | 'centralStationId' | 'moreThanKm' | 'upToKm'> | null;
  /**
   * Operating km from the central station that decided the outcome. It is not the distance from
   * the boarding station, which can lie on the other side of the threshold.
   */
  centralStationKm: number | null;
  /** The zone's central station when applied, otherwise the station itself. */
  billedStationId: SkId<'station'>;
}

export type CityZoneResult = LongDistanceCommon &
  (
    | {
        status: 'OK';
        origin: CityZoneEndpoint;
        destination: CityZoneEndpoint;
        /** Operating km between the two billed stations. */
        billedOperatingKm: number;
      }
    | {
        status: UnpricedFareQuoteStatus;
        origin: null;
        destination: null;
        billedOperatingKm: null;
      }
  );

function endpointIssues(endpoint: CityZoneEndpoint, stationId: string, label: string): string[] {
  const { outcome, zone, centralStationKm, billedStationId } = endpoint;
  const issues: string[] = [];
  if (endpoint.stationId !== stationId) {
    issues.push(`${label} is not the requested station`);
  }
  if (!(CITY_ZONE_OUTCOMES as readonly string[]).includes(outcome)) {
    issues.push(`${label} has unknown outcome ${JSON.stringify(outcome)}`);
  }
  if ((zone === null) !== (outcome === 'not_in_zone')) {
    issues.push(`${label} must name its zone exactly when the station is in one`);
  }
  const billed = outcome === 'applied' ? zone?.centralStationId : endpoint.stationId;
  if (billedStationId !== billed) {
    issues.push(`${label} must be billed at ${billed}`);
  }
  if (zone !== null && (outcome === 'applied' || outcome === 'distance_out_of_range')) {
    if (!isPositiveKm(centralStationKm)) {
      issues.push(`${label} needs the distance from the central station`);
    } else {
      const inRange =
        centralStationKm > zone.moreThanKm &&
        (zone.upToKm === null || centralStationKm <= zone.upToKm);
      if (inRange !== (outcome === 'applied')) {
        issues.push(`${label} is ${outcome} at ${centralStationKm} km from the central station`);
      }
    }
  }
  return issues;
}

export function assertCityZoneResult(result: CityZoneResult): void {
  const issues = commonIssues(result);
  const status: FareQuoteStatus = result.status;
  if (result.status === 'OK') {
    const { originStationId, destinationStationId } = result.request;
    issues.push(
      ...endpointIssues(result.origin, originStationId, 'origin'),
      ...endpointIssues(result.destination, destinationStationId, 'destination'),
    );
    if ((result.origin.outcome === 'same_zone') !== (result.destination.outcome === 'same_zone')) {
      issues.push('same_zone must hold for both ends');
    }
    if (!isPositiveKm(result.billedOperatingKm)) {
      issues.push('a decided result needs billedOperatingKm');
    }
  } else if (
    result.origin !== null ||
    result.destination !== null ||
    result.billedOperatingKm !== null
  ) {
    issues.push(`status ${status} must not carry a decision`);
  }
  requireHonest(issues);
}

// ---------------------------------------------------------------------------
// Stopover (途中下車) and validity
// ---------------------------------------------------------------------------

export const STOPOVER_REFUSALS = [
  'distance_too_short',
  /** The whole route lies in one suburban area (大都市近郊区間). */
  'within_suburban_area',
  /** The station lies in the city zone where the ticket starts or ends. */
  'within_ticket_zone',
  'station_not_on_route',
  /** The ticket type or product does not include stopovers, e.g. IC cards. */
  'product_excluded',
  /** Another cited provision; see the explanation. */
  'other_rule',
] as const;
export type StopoverRefusal = (typeof STOPOVER_REFUSALS)[number];

export interface StopoverStation {
  stationId: SkId<'station'>;
  allowed: boolean;
  /** Set exactly when not allowed. */
  refusal: StopoverRefusal | null;
}

export type StopoverResult = LongDistanceCommon &
  (
    | {
        status: 'OK';
        /** The ticket as a whole; single stations can still be refused. */
        stopoverAllowed: boolean;
        /** Set exactly when `stopoverAllowed` is false. */
        refusal: StopoverRefusal | null;
        validityDays: number;
        /** One entry per station the caller asked about, in the same order. */
        stations: StopoverStation[];
      }
    | {
        status: UnpricedFareQuoteStatus;
        stopoverAllowed: null;
        refusal: null;
        validityDays: null;
        stations: [];
      }
  );

/** `requestedStationIds` are the stopovers the caller asked about; pass `[]` for none. */
export function assertStopoverResult(
  result: StopoverResult,
  requestedStationIds: readonly SkId<'station'>[],
): void {
  const issues = commonIssues(result);
  const status: FareQuoteStatus = result.status;
  if (result.status === 'OK') {
    const { stopoverAllowed, refusal, validityDays, stations } = result;
    if (!Number.isSafeInteger(validityDays) || validityDays < 1) {
      issues.push('a decided result needs a positive whole validityDays');
    }
    const decisions = [{ stationId: 'the ticket', allowed: stopoverAllowed, refusal }, ...stations];
    for (const { stationId, ...decision } of decisions) {
      if (
        decision.allowed !== (decision.refusal === null) ||
        (decision.refusal !== null && !STOPOVER_REFUSALS.includes(decision.refusal))
      ) {
        issues.push(`${stationId} must name a refusal exactly when a stopover is not allowed`);
      }
    }
    if (
      stations.length !== requestedStationIds.length ||
      stations.some(({ stationId }, index) => stationId !== requestedStationIds[index])
    ) {
      issues.push('stations must answer every requested stopover in order');
    }
    if (!stopoverAllowed && stations.some(({ allowed }) => allowed)) {
      issues.push('no station can be allowed on a ticket without stopovers');
    }
  } else if (
    result.stopoverAllowed !== null ||
    result.refusal !== null ||
    result.validityDays !== null ||
    result.stations.length > 0
  ) {
    issues.push(`status ${status} must not carry a decision`);
  }
  requireHonest(issues);
}

// ---------------------------------------------------------------------------
// Split tickets (分割乗車券)
// ---------------------------------------------------------------------------

export interface SplitTicketPart {
  originStationId: SkId<'station'>;
  destinationStationId: SkId<'station'>;
  /** The part of the route this ticket pays for, in travel order. */
  segmentIds: SkId<'segment'>[];
  quote: FareQuote;
}

export const SPLIT_TICKET_REFUSALS = [
  /** A part does not start where the previous one ends, or the ends differ from the request. */
  'parts_not_contiguous',
  /** The parts together skip, repeat or change segments of the route. */
  'route_not_covered',
  'split_point_not_a_station_on_route',
  /** The published rules do not allow this ticket or train to be split here. */
  'forbidden_by_rule',
  'ticket_type_not_supported',
  'part_not_priced',
] as const;
export type SplitTicketRefusalCode = (typeof SPLIT_TICKET_REFUSALS)[number];

export interface SplitTicketRefusal {
  code: SplitTicketRefusalCode;
  /** Zero-based part; `null` when it concerns the whole split. */
  partIndex: number | null;
  message: string;
}

interface SplitTicketCommon extends LongDistanceCommon {
  /** The undivided route both alternatives pay for. */
  segmentIds: SkId<'segment'>[];
  /** The through ticket. It may be unpriced while the split is priced. */
  throughTicket: FareQuote;
  parts: SplitTicketPart[];
}

/**
 * `OK` = the split is lawful and fully priced. `NOT_APPLICABLE` = it is not lawful. An unpriced
 * part passes its own status on. Only base fares are split; limited-express charges follow the
 * train and are quoted separately.
 */
export type SplitTicketResult = SplitTicketCommon &
  (
    | {
        status: 'OK';
        totalAmountYen: number;
        /** Through fare minus split total, negative when splitting costs more; `null` if unknown. */
        savingYen: number | null;
        refusals: [];
      }
    | {
        status: UnpricedFareQuoteStatus;
        totalAmountYen: null;
        savingYen: null;
        refusals: [SplitTicketRefusal, ...SplitTicketRefusal[]];
      }
  );

/** Problems with ends and route, usable by an engine before it prices anything. */
export function findSplitRouteRefusals(
  request: Pick<FareQuoteRequest, 'originStationId' | 'destinationStationId'>,
  segmentIds: readonly SkId<'segment'>[],
  parts: readonly Omit<SplitTicketPart, 'quote'>[],
): SplitTicketRefusal[] {
  const refusals: SplitTicketRefusal[] = [];
  let expected: string = request.originStationId;
  for (const [partIndex, { originStationId, destinationStationId }] of parts.entries()) {
    if (originStationId !== expected) {
      refusals.push({
        code: 'parts_not_contiguous',
        partIndex,
        message: `part starts at ${originStationId}, expected ${expected}`,
      });
    }
    expected = destinationStationId;
  }
  if (parts.length < 2 || expected !== request.destinationStationId) {
    refusals.push({
      code: 'parts_not_contiguous',
      partIndex: null,
      message: 'a split needs at least two parts that end at the destination',
    });
  }
  const covered = parts.flatMap((part) => part.segmentIds);
  if (
    parts.some((part) => part.segmentIds.length === 0) ||
    covered.length !== segmentIds.length ||
    covered.some((segmentId, index) => segmentId !== segmentIds[index])
  ) {
    refusals.push({
      code: 'route_not_covered',
      partIndex: null,
      message: 'the parts must add up to exactly the segments of the route',
    });
  }
  return refusals;
}

export function assertSplitTicketResult(result: SplitTicketResult): void {
  const issues = commonIssues(result);
  const { request, segmentIds, parts, throughTicket } = result;
  const status: FareQuoteStatus = result.status;
  assertHonestFareQuote(throughTicket);
  for (const { breakdown } of [throughTicket, ...parts.map(({ quote }) => quote)]) {
    if (breakdown.some(({ productKind }) => productKind !== 'base_fare')) {
      issues.push('a split compares base fares only; quote surcharges separately');
    }
  }
  let sum = 0;
  let unpriced: UnpricedFareQuoteStatus | null = null;
  for (const [index, { quote, ...part }] of parts.entries()) {
    assertHonestFareQuote(quote);
    if (
      quote.request.originStationId !== part.originStationId ||
      quote.request.destinationStationId !== part.destinationStationId
    ) {
      issues.push(`parts[${index}].quote prices another journey`);
    }
    if (quote.status === 'OK') {
      sum += quote.totalAmountYen;
    } else {
      unpriced ??= quote.status;
    }
  }

  if (result.status === 'OK') {
    issues.push(
      ...findSplitRouteRefusals(request, segmentIds, parts).map(({ message }) => message),
    );
    if (unpriced !== null) {
      issues.push(`an OK split cannot contain a part with status ${unpriced}`);
    } else if (result.totalAmountYen !== sum) {
      issues.push(`parts sum to ${sum} yen but totalAmountYen is ${result.totalAmountYen}`);
    }
    const saving =
      throughTicket.status === 'OK' ? throughTicket.totalAmountYen - result.totalAmountYen : null;
    if (result.savingYen !== saving) {
      issues.push(`savingYen must be ${saving}`);
    }
    if (result.refusals.length > 0) {
      issues.push('an OK split cannot carry refusals');
    }
  } else {
    if (result.totalAmountYen !== null || result.savingYen !== null) {
      issues.push(`status ${status} must not expose an amount`);
    }
    if (result.refusals.length === 0) {
      issues.push(`status ${status} must list its refusals`);
    }
    for (const { code, partIndex, message } of result.refusals) {
      if (
        !SPLIT_TICKET_REFUSALS.includes(code) ||
        isBlank(message) ||
        (partIndex !== null && parts[partIndex] === undefined)
      ) {
        issues.push('each refusal needs a known code, a message and an existing part');
      }
    }
  }
  requireHonest(issues);
}
