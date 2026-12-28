/**
 * Graph 3 · ServiceGraph (contract §5.3): service patterns, trips, stop times, through
 * services and honest operational status.
 */
import type { BaseEntity, DataNature, Provenance, SchedulePrecision } from './base.ts';
import { ContractViolationError } from './errors.ts';
import type { SurchargeType } from './fare.ts';
import { isSkId, type SkId } from './ids.ts';
import type { LocalizedNames } from './locale.ts';

const HEADWAY_DAY_TYPES = ['weekday', 'saturday', 'holiday', 'saturday_holiday', 'daily'] as const;

export interface HeadwayBand {
  dayType: (typeof HEADWAY_DAY_TYPES)[number];
  /** Half-open interval in service-day HH:MM, which may run past midnight. */
  fromTime: string;
  toTime: string;
  headwayMinutesMin: number;
  headwayMinutesMax: number;
}

export interface StopOffset {
  stationId: SkId<'station'>;
  /** Minutes relative to the first departure; null means unverified. */
  arrivalOffsetMinutes: number | null;
  departureOffsetMinutes: number | null;
}

export interface ServiceFrequency {
  servicePatternId: SkId<'service'>;
  stopOffsets: StopOffset[];
  headways: HeadwayBand[];
  schedulePrecision: 'frequency';
  provenance: Provenance;
  validFrom: string | null;
  validTo: string | null;
}

export interface ServiceFareProducts {
  /** Each inner array is a choice of one required product. */
  required: SurchargeType[][];
  optional: SurchargeType[];
  unsupportedRequired: string[];
}

export interface ServicePattern extends BaseEntity<'service'> {
  operatorId: SkId<'operator'>;
  railLineIds: SkId<'line'>[];
  /** As printed by the operator, e.g. `新快速`, `特急`, `普通`. */
  serviceCategory: string;
  stopStationIds: SkId<'station'>[];
  throughServiceId: SkId<'through'> | null;
  /** Absent when the products have not been verified. */
  fareProducts?: ServiceFareProducts;
}

export type TripDirection = 'inbound' | 'outbound' | 'clockwise' | 'counterclockwise' | 'unknown';

export interface Trip extends BaseEntity<'trip'> {
  servicePatternId: SkId<'service'>;
  /** Official train number only. Internal trip IDs must never be shown as one. */
  trainNumber: string | null;
  direction: TripDirection;
  calendarId: string;
  vehicleSeriesId?: SkId<'vehicle'> | null;
  schedulePrecision: SchedulePrecision;
}

export interface StopTime extends BaseEntity<'stoptime'> {
  tripId: SkId<'trip'>;
  stationId: SkId<'station'>;
  sequence: number;
  /** `HH:MM[:SS]`; hours may exceed 23 for after-midnight service (e.g. `24:35`). */
  /** Single published event when the operator does not distinguish arrival and departure. */
  publishedTime?: string;
  arrivalTime: string | null;
  departureTime: string | null;
  platformNumber: string | null;
}

export interface ThroughService extends BaseEntity<'through'> {
  boundaryStationId: SkId<'station'>;
  fromRailLineId: SkId<'line'>;
  toRailLineId: SkId<'line'>;
  operatorIds: SkId<'operator'>[];
  serviceDescription: string;
  notes: string | null;
}

export type OperationalStatusKind = 'normal' | 'delayed' | 'suspended' | 'unavailable';

/** R-07 honest degradation: without a licensed feed the status is always `'unavailable'`. */
export interface OperationalStatus {
  lineId: SkId<'line'>;
  status: OperationalStatusKind;
  message: LocalizedNames | null;
  observedAt: string | null;
  sourceId: string | null;
  dataNature: DataNature;
}

/** ISO service dates. Midnight does not change the date of a 24:xx or 25:xx stop. */
export interface ServiceCalendar {
  readonly calendarId: string;
  /** Monday first. GTFS exceptions, not a national holiday guess, override these flags. */
  readonly weekdays: readonly boolean[];
  readonly startDate: string | null;
  readonly endDate: string | null;
  readonly addedDates: readonly string[];
  readonly removedDates: readonly string[];
  /** Municipal weekday/weekend tables use the local holiday calendar. */
  readonly dayType?: HeadwayBand['dayType'];
}

export function serviceCalendarRunsOn(
  calendar: ServiceCalendar,
  date: string,
  localDay?: 'weekday' | 'saturday' | 'holiday',
): boolean | null {
  const day = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) {
    return null;
  }
  if (calendar.removedDates.includes(date)) {
    return false;
  }
  if (calendar.addedDates.includes(date)) {
    return true;
  }
  if (
    (calendar.startDate !== null && date < calendar.startDate) ||
    (calendar.endDate !== null && date > calendar.endDate)
  ) {
    return false;
  }
  if (calendar.dayType === undefined) {
    return calendar.weekdays[(day.getUTCDay() + 6) % 7] ?? null;
  }
  if (calendar.dayType === 'daily') {
    return true;
  }
  if (localDay === undefined) {
    return null;
  }
  return calendar.dayType === 'saturday_holiday'
    ? localDay !== 'weekday'
    : calendar.dayType === localDay;
}

export interface ServiceGraph {
  calendars?: readonly ServiceCalendar[];
  servicePatterns: ServicePattern[];
  trips: Trip[];
  stopTimes: StopTime[];
  throughServices: ThroughService[];
  frequencies?: ServiceFrequency[];
}

/** The only status allowed when no authorised real-time source exists. */
export function unavailableOperationalStatus(lineId: SkId<'line'>): OperationalStatus {
  return {
    lineId,
    status: 'unavailable',
    message: null,
    observedAt: null,
    sourceId: null,
    dataNature: 'unknown',
  };
}

const SERVICE_TIME_PATTERN = /^(\d{2}):([0-5]\d)(?::([0-5]\d))?$/;

/** Hours 00–47 cover service days that run past midnight. */
const MAX_SERVICE_HOUR = 47;

/** Minutes after service-day start for `HH:MM[:SS]` (seconds floored); `null` if invalid. */
export function serviceTimeToMinutes(value: string): number | null {
  const match = SERVICE_TIME_PATTERN.exec(value);
  if (match === null) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > MAX_SERVICE_HOUR) {
    return null;
  }
  return hours * 60 + minutes;
}

export function isServiceTime(value: unknown): value is string {
  return typeof value === 'string' && serviceTimeToMinutes(value) !== null;
}

export function assertServiceFrequency(freq: ServiceFrequency, pattern: ServicePattern): void {
  const issues: string[] = [];
  if (!isSkId(freq.servicePatternId, 'service') || freq.servicePatternId !== pattern.id) {
    issues.push('servicePatternId must match the service pattern');
  }
  if (freq.schedulePrecision !== 'frequency') {
    issues.push('schedulePrecision must be frequency');
  }
  const { dataNature, sourceIds } = freq.provenance;
  if (
    (dataNature !== 'official' && dataNature !== 'manual-verified') ||
    !Array.isArray(sourceIds) ||
    sourceIds.length === 0 ||
    [...sourceIds].some((id) => typeof id !== 'string' || id.trim() === '')
  ) {
    issues.push(
      'frequency provenance needs official or manual-verified data and non-empty sourceIds',
    );
  }

  if (
    !Array.isArray(freq.stopOffsets) ||
    freq.stopOffsets.length !== pattern.stopStationIds.length ||
    [...freq.stopOffsets].some(
      (stop, index) =>
        !isSkId(stop?.stationId, 'station') || stop.stationId !== pattern.stopStationIds[index],
    )
  ) {
    issues.push('stopOffsets must match the service pattern station order');
  } else {
    let previous = 0;
    for (const stop of freq.stopOffsets) {
      for (const offset of [stop.arrivalOffsetMinutes, stop.departureOffsetMinutes]) {
        if (offset === null) {
          continue;
        }
        if (!Number.isFinite(offset) || offset < previous) {
          issues.push('stop offsets must be finite, non-negative and non-decreasing');
        } else {
          previous = offset;
        }
      }
    }
  }

  if (!Array.isArray(freq.headways)) {
    throw new ContractViolationError('INVALID_SERVICE_FREQUENCY', [
      ...issues,
      'headways must be an array',
    ]);
  }
  for (const band of freq.headways) {
    const from =
      isServiceTime(band.fromTime) && band.fromTime.length === 5
        ? serviceTimeToMinutes(band.fromTime)
        : null;
    const to =
      isServiceTime(band.toTime) && band.toTime.length === 5
        ? serviceTimeToMinutes(band.toTime)
        : null;
    if (!HEADWAY_DAY_TYPES.includes(band.dayType) || from === null || to === null || from >= to) {
      issues.push('headway band needs a valid day type and increasing HH:MM bounds');
    }
    const { headwayMinutesMin: min, headwayMinutesMax: max } = band;
    if (!Number.isFinite(min) || !Number.isFinite(max) || min <= 0 || min > max) {
      issues.push('headway minutes must be positive, finite and ordered min <= max');
    }
  }

  if (issues.length > 0) {
    throw new ContractViolationError('INVALID_SERVICE_FREQUENCY', issues);
  }
}
