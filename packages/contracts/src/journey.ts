/**
 * Graph 5 · JourneyGraph (contract §5.5): personal four-dimensional ride history,
 * commemorative tickets and the HLC sync op-log. Backs `packages/local-db`.
 */
import type { BaseEntity } from './base.ts';
import type { SkId } from './ids.ts';
import type { LocalizedNames } from './locale.ts';

export interface RideRecord extends BaseEntity<'ride'> {
  travelDate: string;
  originStationId: SkId<'station'>;
  destinationStationId: SkId<'station'>;
  segmentIds: SkId<'segment'>[];
  lineId: SkId<'line'> | null;
  vehicleSeriesId: SkId<'vehicle'> | null;
  trainNumber: string | null;
  farePaidYen: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RideSegment {
  rideId: SkId<'ride'>;
  segmentId: SkId<'segment'>;
  direction: 'forward' | 'reverse' | 'unknown';
  operatingKm: number | null;
}

export const VISIT_KINDS = ['boarded', 'alighted', 'transferred', 'passed_through'] as const;
export type VisitKind = (typeof VISIT_KINDS)[number];

/** Visit kinds that count as "been there": the traveller actually got on, off or changed. */
export type CountableVisitKind = Exclude<VisitKind, 'passed_through'>;

export interface VisitedStation {
  rideId: SkId<'ride'>;
  stationId: SkId<'station'>;
  visitKind: VisitKind;
}

export interface CountableVisitedStation extends VisitedStation {
  visitKind: CountableVisitKind;
}

/** SQL predicate `packages/local-db` must use when counting visited stations. */
export const COUNTABLE_VISIT_SQL_PREDICATE = "visit_kind != 'passed_through'";

/** Invariant 6: a station the train merely passed through is never a visit. */
export function isCountableVisit(visit: VisitedStation): visit is CountableVisitedStation {
  return visit.visitKind !== 'passed_through';
}

/** Distinct stations actually visited (passed-through stations excluded). */
export function countVisitedStations(visits: readonly VisitedStation[]): number {
  const stations = new Set<string>();
  for (const visit of visits) {
    if (isCountableVisit(visit)) {
      stations.add(visit.stationId);
    }
  }
  return stations.size;
}

export interface MunicipalityVisit {
  municipalityCode: string;
  names: LocalizedNames;
  prefectureCode: string;
  firstVisitedAt: string;
  /** Only rides with a real boarding, alighting or transfer in the municipality qualify. */
  triggeredByRideId: SkId<'ride'>;
}

/** Only a countable visit may light up a municipality. */
export function canTriggerMunicipalityVisit(visit: VisitedStation): boolean {
  return isCountableVisit(visit);
}

export interface LineCoverage {
  totalSegments: number;
  riddenSegments: number;
  /** Ridden / total by segment count; `0` for a line with no segments. */
  segmentRatio: number;
  /** Ridden / total by operating km; `null` when any segment's km is unknown. */
  kmRatio: number | null;
  /** True only when every segment of the line was actually ridden. */
  isComplete: boolean;
}

export interface JourneyCoverage extends Omit<LineCoverage, 'kmRatio'> {
  knownTotalKm: number;
  knownRiddenKm: number;
  unknownKmSegments: number;
  /** Known ridden / known total operating km; null when the known denominator is zero. */
  knownKmRatio: number | null;
}

export interface LineSegmentRef {
  id: SkId<'segment'>;
  operatingKm: number | null;
}

/**
 * Invariant 6: completion is measured by the track segments actually ridden, never by
 * "rode some part of the line". Segments outside the line are ignored.
 */
export function computeLineCoverage(
  lineSegments: readonly LineSegmentRef[],
  riddenSegmentIds: Iterable<SkId<'segment'>>,
): LineCoverage {
  const {
    totalSegments,
    riddenSegments,
    segmentRatio,
    isComplete,
    unknownKmSegments,
    knownKmRatio,
  } = computeJourneyCoverage(lineSegments, riddenSegmentIds);
  return {
    totalSegments,
    riddenSegments,
    segmentRatio,
    kmRatio: unknownKmSegments === 0 ? knownKmRatio : null,
    isComplete,
  };
}

/** Computes coverage over the caller's selected catalog, deduplicating by segment ID. */
export function computeJourneyCoverage(
  segments: readonly LineSegmentRef[],
  riddenSegmentIds: Iterable<SkId<'segment'>>,
): JourneyCoverage {
  const ridden = new Set<string>(riddenSegmentIds);
  const unique = new Map<string, LineSegmentRef>();
  for (const segment of segments) {
    unique.set(segment.id, segment);
  }
  let riddenCount = 0;
  let totalKm = 0;
  let riddenKm = 0;
  let unknownKmSegments = 0;
  for (const segment of unique.values()) {
    const wasRidden = ridden.has(segment.id);
    if (wasRidden) {
      riddenCount += 1;
    }
    if (segment.operatingKm === null) {
      unknownKmSegments += 1;
    } else {
      totalKm += segment.operatingKm;
      if (wasRidden) {
        riddenKm += segment.operatingKm;
      }
    }
  }
  const total = unique.size;
  return {
    totalSegments: total,
    riddenSegments: riddenCount,
    segmentRatio: total === 0 ? 0 : riddenCount / total,
    knownTotalKm: totalKm,
    knownRiddenKm: riddenKm,
    unknownKmSegments,
    knownKmRatio: totalKm > 0 ? riddenKm / totalKm : null,
    isComplete: total > 0 && riddenCount === total,
  };
}

export interface VehicleSeries extends BaseEntity<'vehicle'> {
  operatorId: SkId<'operator'>;
  seriesCode: string;
  inServicePeriod: string | null;
  carCountOptions: number[];
  assignedLineIds: SkId<'line'>[];
  factConfidence: 'verified' | 'representative' | 'unknown';
}

/** Exact watermark every commemorative ticket must render (invariant 5). */
export const COMMEMORATIVE_WATERMARK = 'SAMPLE · 記念用 · 乗車不可' as const;

export const COMMEMORATIVE_TEMPLATE_IDS = ['jnr-seiji', 'showa-b-ticket', 'kansai-maroon'] as const;
export type CommemorativeTemplateId = (typeof COMMEMORATIVE_TEMPLATE_IDS)[number];

export const MUSEUM_FARE_PRODUCT_KINDS = [
  'jr-fare',
  'jr-ltd-exp-unreserved',
  'jr-ltd-exp-reserved',
  'private-fare',
] as const;
export type MuseumFareProductKind = (typeof MUSEUM_FARE_PRODUCT_KINDS)[number];

export function isMuseumFareProductKind(value: unknown): value is MuseumFareProductKind {
  return (
    typeof value === 'string' && (MUSEUM_FARE_PRODUCT_KINDS as readonly string[]).includes(value)
  );
}

/**
 * v1.2 · Operator-modelled face styles (P3.5-W4-S6). A style only decides paper colour, ground
 * pattern, type feel and field order modelled on a real ticket of that operator; it never adds
 * facts, logos or machine-readable marks. `generic-original` is SENKIRO's own layout for
 * operators (or operator mixes) without a reference face.
 */
export const TICKET_FACE_STYLE_IDS = [
  'jr-east',
  'jr-central',
  'jr-west',
  'hankyu',
  'hanshin',
  'keihan',
  'kintetsu',
  'nankai',
  'osaka-metro',
  'kyoto-subway',
  'tokyo-metro',
  'toei',
  'renraku-jr-private',
  'generic-original',
] as const;
export type TicketFaceStyleId = (typeof TICKET_FACE_STYLE_IDS)[number];

export function isTicketFaceStyleId(value: unknown): value is TicketFaceStyleId {
  return typeof value === 'string' && (TICKET_FACE_STYLE_IDS as readonly string[]).includes(value);
}

export const FACE_FIELD_STATUSES = [
  'ride-confirmed',
  'quote-verified',
  'product-rule',
  'missing',
] as const;
export type FaceFieldStatus = (typeof FACE_FIELD_STATUSES)[number];

export interface FaceFieldValue<T> {
  readonly value: T | null;
  readonly status: FaceFieldStatus;
  readonly sourceRef: string | null;
}

/**
 * Printed face facts for one ticket ("one 联"), persisted on {@link CommemorativeTicket}
 * when collected with an explicit fare product.
 */
export interface MuseumTicketFace {
  readonly kind: MuseumFareProductKind;
  readonly issuerLabel: FaceFieldValue<string>;
  readonly trainName: FaceFieldValue<string>;
  readonly departureTime: FaceFieldValue<string>;
  readonly arrivalTime: FaceFieldValue<string>;
  readonly car: FaceFieldValue<string>;
  readonly seat: FaceFieldValue<string>;
  readonly amountYen: FaceFieldValue<number>;
  /**
   * v1.2 · Operator face style. Absent on v1.1 faces: those keep the P3.5-F1 look. Never
   * inferred when reading old data; only written for new tickets or an explicit user switch.
   */
  readonly styleId?: TicketFaceStyleId;
}

/**
 * v1.3 · Kinds a printed ticket face can show (P4-S12). The first four are the stored
 * `fareProductKind` values and keep their meaning; the rest exist only on
 * {@link PrintedTicketFace}. `MUSEUM_FARE_PRODUCT_KINDS` must not grow with this list: the
 * journey database checks it in SQL and compares that SQL when it reads a backup.
 */
export const PRINTED_TICKET_KINDS = [
  ...MUSEUM_FARE_PRODUCT_KINDS,
  'jr-reserved-seat',
  'private-ltd-exp',
  'private-fare',
  'private-free-pass',
  'jr-free-pass',
] as const;
export type PrintedTicketKind = (typeof PRINTED_TICKET_KINDS)[number];

export function isPrintedTicketKind(value: unknown): value is PrintedTicketKind {
  return typeof value === 'string' && (PRINTED_TICKET_KINDS as readonly string[]).includes(value);
}

/** v1.3 · Layouts measured on real tickets: field positions, lettering and paper only. */
export const PRINTED_TICKET_LAYOUT_IDS = [
  'jr-mars-85',
  'odakyu-ltd-exp',
  'jr-mars-pass',
  'odakyu-free-pass',
  'shinano-fare',
  'tobu-vending',
] as const;
export type PrintedTicketLayoutId = (typeof PRINTED_TICKET_LAYOUT_IDS)[number];

export function isPrintedTicketLayoutId(value: unknown): value is PrintedTicketLayoutId {
  return (
    typeof value === 'string' && (PRINTED_TICKET_LAYOUT_IDS as readonly string[]).includes(value)
  );
}

export interface PrintedTicketEndpoint {
  /** Name as the ticket prints it: a station, or a fare zone such as 東京都区内. */
  readonly name: string;
  readonly roman: string | null;
  /** The one character printed white on black before a fare zone name (区 for 東京都区内). */
  readonly areaMark: string | null;
  /** Line hint in small type before a station whose name is used twice (関 for 関西線). */
  readonly lineHint: string | null;
}

/** Whether the traveller may leave and re-enter on the way, as decided by the fare rules. */
export const PRINTED_STOPOVER_RULES = ['allowed', 'void-in-zone', 'void'] as const;
export type PrintedStopoverRule = (typeof PRINTED_STOPOVER_RULES)[number];

/** `none` = the rules say full fare; a discount nobody recorded is a `missing` field. */
export const PRINTED_DISCOUNTS = ['none', 'student'] as const;
export type PrintedDiscount = (typeof PRINTED_DISCOUNTS)[number];

export interface PrintedProduct {
  readonly name: string;
  readonly subtitle: string | null;
}

/** Row of solid blocks and dots under some titles. Its meaning is not verified. */
export interface PrintedMarkRow {
  readonly solid: number;
  readonly dots: number;
}

/**
 * One issuing line. Office and numbers on a commemorative face are always fictional; the
 * renderer refuses anything that could be a real serial number.
 */
export interface PrintedTicketIssue {
  readonly issuedOn: string | null;
  readonly office: string;
  readonly machineCode: string | null;
  readonly serial: string;
  readonly controlCode: string | null;
  /** Letter and figures at the right edge of a reserved ticket. Meaning not verified. */
  readonly sideCode: string | null;
}

/**
 * v1.3 · Everything printed on one real-format face. A layout only places these values: it
 * holds no validity, stopover or price of its own, and leaves a `missing` field blank.
 */
export interface PrintedTicketFace {
  readonly kind: PrintedTicketKind;
  readonly layoutId: PrintedTicketLayoutId;
  readonly carrierLabel: FaceFieldValue<string>;
  readonly origin: FaceFieldValue<PrintedTicketEndpoint>;
  readonly destination: FaceFieldValue<PrintedTicketEndpoint>;
  /** Route in ticket wording, in travel order. */
  readonly via: FaceFieldValue<readonly string[]>;
  /** The fare route uses a Shinkansen section, printed （幹） beside the title. */
  readonly shinkansenSection: FaceFieldValue<boolean>;
  readonly markRow: FaceFieldValue<PrintedMarkRow>;
  /** First and last day of validity, `YYYY-MM-DD`, both from the fare rules. */
  readonly validFrom: FaceFieldValue<string>;
  readonly validTo: FaceFieldValue<string>;
  /** Tickets that print the first day and a number of days instead of the last day. */
  readonly validityDays: FaceFieldValue<number>;
  readonly stopover: FaceFieldValue<PrintedStopoverRule>;
  readonly travelDate: FaceFieldValue<string>;
  readonly departureTime: FaceFieldValue<string>;
  readonly arrivalTime: FaceFieldValue<string>;
  readonly trainName: FaceFieldValue<string>;
  readonly vehicleLabel: FaceFieldValue<string>;
  readonly car: FaceFieldValue<string>;
  readonly seat: FaceFieldValue<string>;
  readonly smokingRule: FaceFieldValue<'non-smoking'>;
  readonly amountYen: FaceFieldValue<number>;
  readonly discount: FaceFieldValue<PrintedDiscount>;
  /** Part of the price that goes to a connecting company, on a hand-written ticket. */
  readonly connectionYen: FaceFieldValue<number>;
  /** Exchanged once for another train or date, printed as 「乗変」 in a box. */
  readonly rebooked: FaceFieldValue<boolean>;
  /** Name of a pass, with the line the ticket prints with it (English or in brackets). */
  readonly product: FaceFieldValue<PrintedProduct>;
  /** Companies or networks the pass is good for, in printed order. */
  readonly coverage: FaceFieldValue<readonly string[]>;
  /** Conditions or remarks in the ticket's own words, one entry per paragraph. */
  readonly remarks: FaceFieldValue<readonly string[]>;
  /** Net reservation service printed above the title. */
  readonly salesChannel: FaceFieldValue<string>;
  /** Bought by credit card, printed as 「C制」 in a box. */
  readonly cardPurchase: FaceFieldValue<boolean>;
  /** One line, or two when a net reservation was collected at a station. */
  readonly issues: FaceFieldValue<readonly PrintedTicketIssue[]>;
  readonly nonValidWatermark: typeof COMMEMORATIVE_WATERMARK;
  readonly allowsBarcode: false;
}

/** Groups multiple printed parts ("联") collected together for a single ride. */
export interface CommemorativeTicketPartSet {
  readonly setId: string;
  readonly part: number;
  readonly partCount: number;
}

/** Non-valid collectible card. Never machine-readable (no QR, barcode or magnetic stripe). */
export interface CommemorativeTicket extends BaseEntity<'ticket'> {
  rideId: SkId<'ride'> | null;
  templateId: CommemorativeTemplateId;
  displayOrigin: LocalizedNames;
  displayDestination: LocalizedNames;
  travelDate: string;
  seatClassLabel: string | null;
  fareProductKind: MuseumFareProductKind | null;
  face: MuseumTicketFace | null;
  partSet: CommemorativeTicketPartSet | null;
  nonValidWatermark: typeof COMMEMORATIVE_WATERMARK;
  allowsBarcode: false;
}

export type SyncEntityType =
  | 'ride'
  | 'ride_segment'
  | 'visited_station'
  | 'municipality_visit'
  | 'ticket';

/** HLC-based idempotent sync log row. */
export interface SyncOpLogEntry {
  opId: string;
  /** Hybrid Logical Clock: `<iso_or_ms>-<counter>-<nodeId>`. */
  hlc: string;
  entityType: SyncEntityType;
  entityId: string;
  op: 'upsert' | 'delete';
  /** May be `null` for `delete`. */
  payloadJson: string | null;
  /** `null` while not yet synced. */
  syncedAt: string | null;
  createdAt: string;
}

export interface ParsedHlc {
  time: string;
  counter: number;
  nodeId: string;
}

const HLC_PATTERN = /^(\d+|\d{4}-\d{2}-\d{2}T[0-9:.]+(?:Z|[+-]\d{2}:\d{2}))-(\d+)-([A-Za-z0-9_]+)$/;

/** Parse `<iso_or_ms>-<counter>-<nodeId>`; `null` when malformed. */
export function parseHlc(value: string): ParsedHlc | null {
  const match = HLC_PATTERN.exec(value);
  if (match === null) {
    return null;
  }
  const [, time = '', counter = '', nodeId = ''] = match;
  return { time, counter: Number(counter), nodeId };
}

export interface JourneyGraph {
  rides: RideRecord[];
  rideSegments: RideSegment[];
  visitedStations: VisitedStation[];
  municipalityVisits: MunicipalityVisit[];
  vehicleSeries: VehicleSeries[];
  tickets: CommemorativeTicket[];
  opLog: SyncOpLogEntry[];
}
