import { z } from 'zod';
import { APP_HUBS, APP_REGIONS, type AppRegion } from './app-search-params.ts';
import type { DataNature, Provenance, SchedulePrecision } from './base.ts';
import {
  assertHonestFareQuote,
  assertHonestItineraryFare,
  FARE_QUOTE_STATUSES,
  type FareExplanationNode,
  type FareExplanationStep,
  type FareQuote,
  type FareQuoteDraft,
  type FareQuoteRequest,
  type ItineraryFare,
  type ItineraryFareRequest,
  type SurchargeType,
  type TicketType,
} from './fare.ts';
import { type EntityIdPrefix, isSkId, type SkId } from './ids.ts';
import type { RouteQuery } from './route.ts';
import {
  assertRouteItinerary,
  isItineraryId,
  ROUTE_SORT_STRATEGIES,
  type RoutePlanResult,
  type RouteWarningCode,
} from './route.ts';
import { isServiceTime } from './service.ts';
import type { LineClass } from './track.ts';

export const ROUTE_WORKER_PROTOCOL_VERSION = 1 as const;

export type RouteWorkerRequest =
  | { type: 'init'; requestId: string; protocolVersion: 1; region: AppRegion }
  | { type: 'plan'; requestId: string; query: RouteQuery }
  | { type: 'fare'; requestId: string; request: ItineraryFareRequest }
  | { type: 'quote'; requestId: string; request: FareQuoteRequest }
  | { type: 'cancel'; requestId: string; targetRequestId: string };

export type RouteWorkerErrorCode =
  | 'protocol-mismatch'
  | 'not-initialized'
  | 'invalid-message'
  | 'unsupported-region'
  | 'internal';

export type RouteWorkerResponse =
  | {
      type: 'ready';
      requestId: string;
      protocolVersion: 1;
      region: AppRegion;
      networkVersion: string;
      buildMs: number;
    }
  | { type: 'plan-result'; requestId: string; result: RoutePlanResult }
  | { type: 'fare-result'; requestId: string; fare: ItineraryFare }
  | { type: 'quote-result'; requestId: string; quote: FareQuote }
  | { type: 'cancelled'; requestId: string }
  | { type: 'error'; requestId: string; code: RouteWorkerErrorCode; message: string };

function skId<T extends EntityIdPrefix>(prefix: T) {
  return z.custom<SkId<T>>((value) => isSkId(value, prefix));
}

const stationId = skId('station');
const operatorId = skId('operator');
const segmentId = skId('segment');
const lineId = skId('line');
const serviceId = skId('service');
const throughId = skId('through');
const complexId = skId('complex');
const placeId = skId('place');
const region = z.enum(APP_REGIONS);
const requestId = z.string();
const itineraryId = z.string().refine(isItineraryId);
const date = z.iso.date();
const serviceMinute = z.string().length(5).refine(isServiceTime);
const text = z.string();
const minutes = z.number().nonnegative();
const count = z.int().nonnegative();
const fareStatus = z.enum(FARE_QUOTE_STATUSES);
const ticketType = z.enum(['ordinary_paper', 'ic_card'] satisfies TicketType[]);
const surcharge = z.enum([
  'none',
  'limited_express_non_reserved',
  'limited_express_reserved',
  'green_car',
  'gran_class',
  'privace',
  'premium_car',
  'kintetsu_limited_express',
  'hinotori',
  'hinotori_regular',
  'hinotori_premium',
  'a_seat',
] satisfies SurchargeType[]);
const dataNature = z.enum([
  'official',
  'licensed-third-party',
  'derived',
  'manual-verified',
  'synthetic',
  'unknown',
] satisfies DataNature[]);
const schedulePrecision = z.enum([
  'timetable',
  'frequency',
  'demo_synthetic',
] satisfies SchedulePrecision[]);
const lineClass = z.enum([
  'shinkansen',
  'trunk',
  'local_line',
  'metro',
  'private',
  'unknown',
] satisfies LineClass[]);
const localizedNames = z.strictObject({
  ja: text.nullable(),
  ja_kana: text.nullable(),
  en: text.nullable(),
  zh: text.nullable(),
});
const provenance = z
  .strictObject({
    sourceIds: z.array(text),
    dataNature,
    lastVerifiedAt: text.nullable(),
    note: text.optional(),
  })
  .transform(({ note, ...value }): Provenance => (note === undefined ? value : { ...value, note }));

const placeRef = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('station'), stationId }),
  z.strictObject({ kind: z.literal('complex'), complexId }),
  z.strictObject({ kind: z.literal('area'), areaId: skId('area') }),
]);
const timeConstraint = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('depart_at'), date, time: serviceMinute }),
  z.strictObject({ kind: z.literal('arrive_by'), date, time: serviceMinute }),
  z.strictObject({ kind: z.literal('any_time'), date }),
]);
const routeQuery = z.strictObject({
  region,
  origin: placeRef,
  destination: placeRef,
  time: timeConstraint,
  sort: z.enum(ROUTE_SORT_STRATEGIES),
  ticketType,
  maxTransfers: count.max(5),
  maxItineraries: count.min(1).max(12),
  allowShinkansen: z.boolean(),
  allowSurchargeTrains: z.boolean(),
  transferAllowance: z.enum(['standard', 'relaxed']),
});

const fareRequest = z.strictObject({
  itineraryId,
  travelDate: date,
  ticketType,
  rides: z.array(
    z.strictObject({
      legId: text,
      operatorIds: z.array(operatorId),
      railLineIds: z.array(lineId),
      segmentIds: z.array(segmentId),
      boardStationId: stationId,
      alightStationId: stationId,
      servicePatternId: serviceId,
      serviceCategory: text,
      throughServiceId: throughId.nullable(),
      surcharges: z.array(surcharge),
    }),
  ),
});
const quoteRequest = z
  .strictObject({
    originStationId: stationId,
    destinationStationId: stationId,
    viaStationIds: z.array(stationId).optional(),
    actualSegmentIds: z.array(segmentId).optional(),
    preferShinkansen: z.boolean().optional(),
    routePreference: z
      .union([z.enum(['shortest', 'shinkansen']), z.templateLiteral(['pack:', text])])
      .optional(),
    travelDate: date,
    ticketType,
    requireStopover: z.boolean().optional(),
    surchargeType: surcharge.optional(),
  })
  .transform(
    ({
      viaStationIds,
      actualSegmentIds,
      preferShinkansen,
      routePreference,
      requireStopover,
      surchargeType,
      ...required
    }): FareQuoteRequest => ({
      ...required,
      ...(viaStationIds === undefined ? {} : { viaStationIds }),
      ...(actualSegmentIds === undefined ? {} : { actualSegmentIds }),
      ...(preferShinkansen === undefined ? {} : { preferShinkansen }),
      ...(routePreference === undefined ? {} : { routePreference }),
      ...(requireStopover === undefined ? {} : { requireStopover }),
      ...(surchargeType === undefined ? {} : { surchargeType }),
    }),
  );

const resolvedPath = z.strictObject({
  stationIds: z.array(stationId),
  segmentIds: z.array(segmentId),
  legs: z.array(
    z.strictObject({
      segmentId,
      fromStationId: stationId,
      toStationId: stationId,
      railLineId: lineId,
      operatorId,
      operatingKm: minutes.nullable(),
      isShinkansen: z.boolean(),
      lineClass,
    }),
  ),
  totalOperatingKm: minutes.nullable(),
  operatorsInvolved: z.array(operatorId),
  usesShinkansen: z.boolean(),
  usesLocalLine: z.boolean(),
  commonFareZoneTags: z.array(text),
  hasRepeatedStationOrSegment: z.boolean(),
});
const explanationStep = z
  .strictObject({
    ruleId: text,
    articleRef: text,
    officialUrl: text,
    applied: z.boolean(),
    status: z.enum(['APPLIED', 'REJECTED', 'NOT_APPLICABLE', 'WARNING']),
    reason: text,
    details: text.optional(),
  })
  .transform(
    ({ details, ...value }): FareExplanationStep =>
      details === undefined ? value : { ...value, details },
  );
const fareKind = z.enum(['base_fare', 'surcharge']);
const fareQuote = z
  .strictObject({
    id: skId('quote'),
    request: quoteRequest,
    status: fareStatus,
    statusReason: text,
    isSyntheticTariff: z.boolean(),
    tariffDisclaimer: text.nullable(),
    actualPath: resolvedPath.nullable(),
    billedPath: resolvedPath.nullable(),
    pathsDiffer: z.boolean(),
    pathDiffSummary: text.nullable(),
    validityDays: count.nullable(),
    stopoverAllowed: z.boolean().nullable(),
    explanation: z.array(explanationStep),
    ruleVersionUsed: text.nullable(),
    candidateRoutes: z
      .array(
        z.strictObject({ id: text, label: text, path: resolvedPath, isBilledPath: z.boolean() }),
      )
      .optional(),
    provenance,
    totalAmountYen: count.nullable(),
    breakdown: z.array(
      z.strictObject({
        label: text,
        productKind: fareKind,
        operatorId: operatorId.nullable(),
        distanceKm: minutes.nullable(),
        amountYen: count.nullable(),
        dataNature,
        notes: text,
      }),
    ),
  })
  .transform(({ candidateRoutes, ...required }): FareQuote => {
    const quote: FareQuoteDraft =
      candidateRoutes === undefined ? required : { ...required, candidateRoutes };
    assertHonestFareQuote(quote);
    return quote;
  });

const explanationNode: z.ZodType<FareExplanationNode> = z.lazy(() =>
  z.strictObject({
    id: text,
    label: localizedNames,
    amountYen: count.nullable(),
    status: fareStatus,
    rule: z
      .strictObject({
        ruleId: text,
        articleRef: text,
        officialUrl: text,
        ruleVersion: text.nullable(),
        validFrom: text.nullable(),
      })
      .nullable(),
    children: z.array(explanationNode),
  }),
);
const itineraryFare = z
  .strictObject({
    itineraryId,
    travelDate: date,
    ticketType,
    components: z.array(
      z.strictObject({
        id: text,
        kind: fareKind,
        legIds: z.array(text),
        operatorIds: z.array(operatorId),
        quote: fareQuote,
      }),
    ),
    tree: z.array(explanationNode),
    disclaimers: z.array(text),
    statusReason: text,
    status: fareStatus,
    totalAmountYen: count.nullable(),
  })
  .transform((fare): ItineraryFare => {
    assertHonestItineraryFare(fare);
    return fare;
  });

const rideLeg = z.strictObject({
  kind: z.literal('ride'),
  id: text,
  servicePatternId: serviceId,
  serviceCategory: text,
  tripId: skId('trip').nullable(),
  trainNumber: text.nullable(),
  operatorIds: z.array(operatorId),
  railLineIds: z.array(lineId),
  throughServiceId: throughId.nullable(),
  boardStationId: stationId,
  alightStationId: stationId,
  stopStationIds: z.array(stationId),
  segmentIds: z.array(segmentId),
  departureTime: text.refine(isServiceTime).nullable(),
  arrivalTime: text.refine(isServiceTime).nullable(),
  rideMinutes: minutes,
  headway: z
    .strictObject({
      min: z.number().positive(),
      max: z.number().positive(),
    })
    .refine(({ min, max }) => min <= max)
    .nullable(),
  schedulePrecision,
  fareProducts: z
    .strictObject({
      required: z.array(z.array(surcharge).min(1)),
      optional: z.array(surcharge),
      unsupportedRequired: z.array(text),
    })
    .nullable(),
  provenance,
});
const transferLeg = z.strictObject({
  kind: z.literal('transfer'),
  id: text,
  fromStationId: stationId,
  toStationId: stationId,
  complexId: complexId.nullable(),
  gateType: z.enum(['same_station', 'in_gate', 'out_of_gate', 'unknown']),
  gatePasses: count.nullable(),
  levelChanges: count.nullable(),
  stepFree: z.boolean().nullable(),
  inferredLinkCount: count.nullable(),
  allowanceMinutes: minutes,
  allowanceBasis: z.enum(['hub-profile', 'interchange', 'same-station', 'default']),
  allowancePolicy: z.literal('sk-transfer-allowance-v1'),
  walkingMinutes: z.null(),
  preview: z
    .strictObject({
      hub: z.enum(APP_HUBS),
      fromPlaceId: placeId,
      toPlaceId: placeId,
      stepFree: z.boolean(),
    })
    .nullable(),
});
const duration = z
  .strictObject({
    nature: z.enum(['timetable', 'frequency']),
    minMinutes: minutes,
    expectedMinutes: minutes.nullable(),
    maxMinutes: minutes.nullable(),
  })
  .refine(({ nature, minMinutes, expectedMinutes, maxMinutes }) => {
    if (nature === 'timetable') {
      return minMinutes === expectedMinutes && minMinutes === maxMinutes;
    }
    return expectedMinutes === null || maxMinutes === null
      ? expectedMinutes === maxMinutes
      : minMinutes <= expectedMinutes && expectedMinutes <= maxMinutes;
  });
const routeItinerary = z
  .strictObject({
    id: itineraryId,
    originStationId: stationId,
    destinationStationId: stationId,
    legs: z.array(z.discriminatedUnion('kind', [rideLeg, transferLeg])),
    duration,
    transfers: count,
    operatorIds: z.array(operatorId),
    usesShinkansen: z.boolean(),
    requiresSurcharge: z.boolean(),
    stepFree: z.boolean().nullable(),
    gatePasses: count.nullable(),
    schedulePrecision,
    fare: itineraryFare.nullable(),
    warnings: z.array(
      z.strictObject({
        code: z.enum([
          'frequency-schedule',
          'transfer-estimated',
          'endpoint-differs',
          'step-free-unverified',
          'fare-products-unverified',
          'fare-unavailable',
        ] satisfies RouteWarningCode[]),
        legIds: z.array(text),
        message: localizedNames,
      }),
    ),
    provenance,
  })
  .transform((itinerary) => {
    assertRouteItinerary(itinerary);
    return itinerary;
  });
const planResult = z.strictObject({
  query: routeQuery,
  status: z.enum(['OK', 'NO_ROUTE', 'INVALID_QUERY', 'UNSUPPORTED_REGION', 'MISSING_DATA']),
  statusReason: text,
  itineraries: z.array(routeItinerary),
  expandedOriginIds: z.array(stationId),
  expandedDestinationIds: z.array(stationId),
  networkVersion: text,
  computeMs: minutes,
});

const protocolVersion = z.literal(ROUTE_WORKER_PROTOCOL_VERSION);
const requestSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('init'), requestId, protocolVersion, region }),
  z.strictObject({ type: z.literal('plan'), requestId, query: routeQuery }),
  z.strictObject({ type: z.literal('fare'), requestId, request: fareRequest }),
  z.strictObject({ type: z.literal('quote'), requestId, request: quoteRequest }),
  z.strictObject({ type: z.literal('cancel'), requestId, targetRequestId: requestId }),
]);
const responseSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('ready'),
    requestId,
    protocolVersion,
    region,
    networkVersion: text,
    buildMs: minutes,
  }),
  z.strictObject({ type: z.literal('plan-result'), requestId, result: planResult }),
  z.strictObject({ type: z.literal('fare-result'), requestId, fare: itineraryFare }),
  z.strictObject({ type: z.literal('quote-result'), requestId, quote: fareQuote }),
  z.strictObject({ type: z.literal('cancelled'), requestId }),
  z.strictObject({
    type: z.literal('error'),
    requestId,
    code: z.enum([
      'protocol-mismatch',
      'not-initialized',
      'invalid-message',
      'unsupported-region',
      'internal',
    ] satisfies RouteWorkerErrorCode[]),
    message: text,
  }),
]);

function parseMessage<T>(schema: z.ZodType<T>, value: unknown): T | null {
  try {
    const result = schema.safeParse(value);
    return result.success ? result.data : null;
  } catch {
    // Honesty guards, hostile getters and cyclic input can throw during validation.
    return null;
  }
}

export function parseRouteWorkerRequest(value: unknown): RouteWorkerRequest | null {
  return parseMessage(requestSchema, value);
}

export function parseRouteWorkerResponse(value: unknown): RouteWorkerResponse | null {
  return parseMessage(responseSchema, value);
}
