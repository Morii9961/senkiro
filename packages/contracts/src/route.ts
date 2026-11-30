import type { AppHub, AppRegion } from './app-search-params.ts';
import type { BaseEntity, Provenance, SchedulePrecision } from './base.ts';
import { ContractViolationError } from './errors.ts';
import { assertHonestItineraryFare, type ItineraryFare, type TicketType } from './fare.ts';
import { isSkId, type SkId } from './ids.ts';
import type { LocalizedNames } from './locale.ts';
import type { ServiceFareProducts } from './service.ts';

export const ROUTE_SORT_STRATEGIES = [
  'fastest',
  'cheapest',
  'fewest_transfers',
  'step_free',
] as const;
export type RouteSortStrategy = (typeof ROUTE_SORT_STRATEGIES)[number];

export type RoutePlaceRef =
  | { kind: 'station'; stationId: SkId<'station'> }
  | { kind: 'complex'; complexId: SkId<'complex'> }
  | { kind: 'area'; areaId: SkId<'area'> };

export type RouteTimeConstraint =
  | { kind: 'depart_at'; date: string; time: string }
  | { kind: 'arrive_by'; date: string; time: string }
  | { kind: 'any_time'; date: string };

export interface RouteQuery {
  region: AppRegion;
  origin: RoutePlaceRef;
  destination: RoutePlaceRef;
  time: RouteTimeConstraint;
  sort: RouteSortStrategy;
  ticketType: TicketType;
  maxTransfers: number;
  maxItineraries: number;
  allowShinkansen: boolean;
  allowSurchargeTrains: boolean;
  transferAllowance: 'standard' | 'relaxed';
}

export const DEFAULT_ROUTE_QUERY_OPTIONS = {
  sort: 'fastest',
  ticketType: 'ic_card',
  maxTransfers: 3,
  maxItineraries: 8,
  allowShinkansen: true,
  allowSurchargeTrains: true,
  transferAllowance: 'standard',
} as const satisfies Omit<RouteQuery, 'region' | 'origin' | 'destination' | 'time'>;

/** A group of independent stations offered as possible origins or destinations. */
export interface RouteArea extends BaseEntity<'area'> {
  region: AppRegion;
  members: Array<{
    stationId: SkId<'station'>;
    role: 'core' | 'nearby';
    /** Access instructions without a walking-time estimate. */
    accessNote: LocalizedNames | null;
  }>;
}

export interface RouteDuration {
  nature: 'timetable' | 'frequency';
  /** Timetable values are equal. Frequency bounds include waiting time above the minimum. */
  minMinutes: number;
  /** Both bounds are null when any required headway is unknown. */
  expectedMinutes: number | null;
  maxMinutes: number | null;
}

export interface RouteRideLeg {
  kind: 'ride';
  id: string;
  servicePatternId: SkId<'service'>;
  serviceCategory: string;
  tripId: SkId<'trip'> | null;
  /** Official train number only; null in frequency mode. */
  trainNumber: string | null;
  operatorIds: SkId<'operator'>[];
  railLineIds: SkId<'line'>[];
  throughServiceId: SkId<'through'> | null;
  boardStationId: SkId<'station'>;
  alightStationId: SkId<'station'>;
  stopStationIds: SkId<'station'>[];
  segmentIds: SkId<'segment'>[];
  departureTime: string | null;
  arrivalTime: string | null;
  rideMinutes: number;
  headway: { min: number; max: number } | null;
  schedulePrecision: SchedulePrecision;
  /** Null when the products have not been verified. */
  fareProducts: ServiceFareProducts | null;
  provenance: Provenance;
}

export interface HubTransferPreview {
  hub: AppHub;
  fromPlaceId: SkId<'place'>;
  toPlaceId: SkId<'place'>;
  stepFree: boolean;
}

export interface RouteTransferLeg {
  kind: 'transfer';
  id: string;
  fromStationId: SkId<'station'>;
  toStationId: SkId<'station'>;
  complexId: SkId<'complex'> | null;
  gateType: 'same_station' | 'in_gate' | 'out_of_gate' | 'unknown';
  gatePasses: number | null;
  levelChanges: number | null;
  stepFree: boolean | null;
  inferredLinkCount: number | null;
  allowanceMinutes: number;
  allowanceBasis: 'hub-profile' | 'interchange' | 'same-station' | 'default';
  allowancePolicy: 'sk-transfer-allowance-v1';
  walkingMinutes: null;
  preview: HubTransferPreview | null;
}

export type RouteLeg = RouteRideLeg | RouteTransferLeg;

export type RouteWarningCode =
  | 'frequency-schedule'
  | 'transfer-estimated'
  | 'endpoint-differs'
  | 'step-free-unverified'
  | 'fare-products-unverified'
  | 'fare-unavailable';

export interface RouteWarning {
  code: RouteWarningCode;
  legIds: string[];
  message: LocalizedNames;
}

export interface RouteItinerary {
  id: string;
  originStationId: SkId<'station'>;
  destinationStationId: SkId<'station'>;
  /** Alternating ride and transfer legs, starting and ending with a ride. */
  legs: RouteLeg[];
  duration: RouteDuration;
  transfers: number;
  operatorIds: SkId<'operator'>[];
  usesShinkansen: boolean;
  requiresSurcharge: boolean;
  stepFree: boolean | null;
  gatePasses: number | null;
  schedulePrecision: SchedulePrecision;
  /** Null until the fare has been calculated. */
  fare: ItineraryFare | null;
  warnings: RouteWarning[];
  provenance: Provenance;
}

export interface RoutePlanResult {
  query: RouteQuery;
  status: 'OK' | 'NO_ROUTE' | 'INVALID_QUERY' | 'UNSUPPORTED_REGION' | 'MISSING_DATA';
  statusReason: string;
  itineraries: RouteItinerary[];
  expandedOriginIds: SkId<'station'>[];
  expandedDestinationIds: SkId<'station'>[];
  networkVersion: string;
  computeMs: number;
}

export function parseRoutePlaceRef(value: string): RoutePlaceRef | null {
  if (isSkId(value, 'station')) {
    return { kind: 'station', stationId: value };
  }
  if (isSkId(value, 'complex')) {
    return { kind: 'complex', complexId: value };
  }
  if (isSkId(value, 'area')) {
    return { kind: 'area', areaId: value };
  }
  return null;
}

export function isItineraryId(value: unknown): value is string {
  return typeof value === 'string' && /^itin-[0-9a-f]{8,16}$/.test(value);
}

export function assertRouteItinerary(it: RouteItinerary): void {
  const issues: string[] = [];
  if (!isItineraryId(it.id)) {
    issues.push('id must be itin- followed by 8–16 lowercase hexadecimal digits');
  }
  if (!Array.isArray(it.legs) || it.legs[0]?.kind !== 'ride' || it.legs.at(-1)?.kind !== 'ride') {
    throw new ContractViolationError('INVALID_ROUTE_ITINERARY', [
      ...issues,
      'legs must start and end with a ride',
    ]);
  }

  const legIds = new Set<string>();
  let transfers = 0;
  let stepFree: boolean | null = true;
  let gatePasses: number | null = 0;
  for (const [index, leg] of it.legs.entries()) {
    if (leg?.kind !== (index % 2 === 0 ? 'ride' : 'transfer')) {
      issues.push('legs must alternate ride and transfer');
      continue;
    }
    if (typeof leg.id !== 'string' || leg.id.trim() === '' || legIds.has(leg.id)) {
      issues.push('leg IDs must be non-empty and unique within the itinerary');
    }
    legIds.add(leg.id);
    if (leg.kind === 'ride') {
      if (
        leg.schedulePrecision === 'frequency' &&
        (leg.tripId !== null ||
          leg.trainNumber !== null ||
          leg.departureTime !== null ||
          leg.arrivalTime !== null)
      ) {
        issues.push('frequency rides must not expose a trip ID, train number or clock times');
      }
      continue;
    }

    transfers += 1;
    if (leg.walkingMinutes !== null) {
      issues.push('walkingMinutes must be null');
    }
    if (leg.stepFree !== true && leg.stepFree !== false && leg.stepFree !== null) {
      issues.push('transfer stepFree must be boolean or null');
    }
    if (leg.stepFree === false || (stepFree === true && leg.stepFree === null)) {
      stepFree = leg.stepFree;
    }
    if (leg.gatePasses !== null && (!Number.isSafeInteger(leg.gatePasses) || leg.gatePasses < 0)) {
      issues.push('transfer gatePasses must be a non-negative integer or null');
    }
    gatePasses =
      gatePasses === null || leg.gatePasses === null ? null : gatePasses + leg.gatePasses;
  }

  if (it.transfers !== transfers) {
    issues.push('transfers must match the number of transfer legs');
  }
  if (it.stepFree !== stepFree) {
    issues.push('stepFree must match the transfer legs');
  }
  if (it.gatePasses !== gatePasses || (gatePasses !== null && !Number.isSafeInteger(gatePasses))) {
    issues.push('gatePasses must match the transfer legs');
  }
  if (issues.length > 0) {
    throw new ContractViolationError('INVALID_ROUTE_ITINERARY', issues);
  }
  if (it.fare !== null) {
    assertHonestItineraryFare(it.fare);
  }
}
