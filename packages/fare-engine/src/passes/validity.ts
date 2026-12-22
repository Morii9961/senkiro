import type { PassPeriod, PassPrice, PassTripRequest } from '@senkiro/contracts';
import type { PassDayRule, PassDefinition } from './terms.ts';

const DAY = 1440;
/** The latest service time counted as part of a day whose departure time is unknown (30:00). */
const SERVICE_DAY_END = 1800;
/** A later train of a journey starts at most this long after the journey does. */
const JOURNEY_SPAN = 180;

export function dayNumber(date: string): number {
  return Math.round(Date.parse(`${date}T00:00:00.000Z`) / 86_400_000);
}

export function dateOfDay(day: number): string {
  return new Date(day * 86_400_000).toISOString().slice(0, 10);
}

/** The same day `months` later, or the last day of that month when it is shorter. */
function addMonths(date: string, months: number): string {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, last)))
    .toISOString()
    .slice(0, 10);
}

export type UseOfPass = 'in' | 'out' | 'unknown';

/** One way to use the pass: the days or hours it is valid. */
export interface PassWindow {
  /** The first date of use. */
  startDate: string;
  validityAt(journeyIndex: number, rideIndex: number): UseOfPass;
}

export interface TripTiming {
  travelDate: string;
  /** Minutes after midnight of the travel date; `null` when unknown. */
  departure: number | null;
}

/** The days of the pass that a departure may belong to. Two when the terms leave it open. */
export function passDaysOf({ travelDate, departure }: TripTiming, rule: PassDayRule): number[] {
  const day = dayNumber(travelDate);
  if (departure === null || rule === 'last_train') {
    return [day];
  }
  if (rule === 'midnight') {
    return [day + Math.floor(departure / DAY)];
  }
  if (rule === 'three_am') {
    return [day + Math.floor((departure - 180) / DAY)];
  }
  return departure >= DAY ? [day, day + 1] : [day];
}

export function isWithin({ from, to }: PassPeriod, date: string): boolean {
  return (from === null || from <= date) && (to === null || date <= to);
}

/** The last day on which a pass bought now may first be used; `null` when none is published. */
export function latestStart(
  { terms }: PassDefinition,
  { date, channel }: PassTripRequest['purchase'],
): string | null {
  const limit =
    (channel === null ? undefined : terms.startLimits[channel]) ?? terms.startLimits.any;
  if (limit === undefined) {
    return null;
  }
  return 'months' in limit
    ? addMonths(date, limit.months)
    : dateOfDay(dayNumber(date) + limit.days);
}

interface StartBounds {
  earliest: number;
  latest: number;
}

function dayWindows(
  days: number,
  timings: readonly TripTiming[],
  rule: PassDayRule,
  periods: readonly PassPeriod[],
  bounds: StartBounds,
): PassWindow[] {
  const journeyDays = timings.map((timing) => passDaysOf(timing, rule));
  // Only the first departure of a journey is known; a change of trains may cross the day line.
  const laterDays = timings.map(({ travelDate, departure }, index) => [
    ...new Set([
      ...(journeyDays[index] ?? []),
      ...(departure === null
        ? []
        : passDaysOf({ travelDate, departure: departure + JOURNEY_SPAN }, rule)),
    ]),
  ]);
  const daysOfRide = (journeyIndex: number, rideIndex: number) =>
    (rideIndex > 0 ? laterDays : journeyDays)[journeyIndex] ?? [];
  const starts = new Set<number>();
  for (const day of laterDays.flat()) {
    for (const { from, to } of periods) {
      const lastStart = Math.min(
        bounds.latest,
        to === null ? Number.POSITIVE_INFINITY : dayNumber(to) - days + 1,
      );
      const firstStart = Math.max(
        bounds.earliest,
        from === null ? Number.NEGATIVE_INFINITY : dayNumber(from),
      );
      const start = Math.min(day, lastStart);
      if (start >= firstStart && start + days > day) {
        starts.add(start);
      }
    }
  }
  return [...starts]
    .sort((a, b) => a - b)
    .map((start) => ({
      startDate: dateOfDay(start),
      validityAt(journeyIndex, rideIndex) {
        const possible = daysOfRide(journeyIndex, rideIndex);
        const inside = possible.filter((day) => day >= start && day < start + days);
        return inside.length === 0 ? 'out' : inside.length === possible.length ? 'in' : 'unknown';
      },
    }));
}

function hourWindows(
  hours: number,
  timings: readonly TripTiming[],
  periods: readonly PassPeriod[],
  bounds: StartBounds,
  startsOnPass: (journeyIndex: number) => boolean,
): PassWindow[] {
  const span = ({ travelDate, departure }: TripTiming) => {
    const base = dayNumber(travelDate) * DAY;
    return departure === null
      ? { from: base, to: base + SERVICE_DAY_END }
      : { from: base + departure, to: base + departure };
  };
  return timings.flatMap((first, firstIndex): PassWindow[] => {
    const day = dayNumber(first.travelDate);
    if (
      day < bounds.earliest ||
      day > bounds.latest ||
      !periods.some((period) => isWithin(period, first.travelDate))
    ) {
      return [];
    }
    const start = span(first);
    // The clock starts at the first gate of the pass, which may come after another train.
    const latestEntry = start.to + (startsOnPass(firstIndex) ? 0 : JOURNEY_SPAN);
    return [
      {
        startDate: first.travelDate,
        validityAt(journeyIndex, rideIndex) {
          const timing = timings[journeyIndex];
          if (timing === undefined || journeyIndex < firstIndex) {
            return 'out';
          }
          // The trains of one service day run for less than 24 hours.
          if (timing.travelDate === first.travelDate) {
            return 'in';
          }
          const entry = span(timing);
          const longest = entry.to + (rideIndex > 0 ? JOURNEY_SPAN : 0) - start.from;
          const shortest = entry.from - latestEntry;
          const limit = hours * 60;
          return longest < limit ? 'in' : shortest >= limit ? 'out' : 'unknown';
        },
      },
    ];
  });
}

export interface PassWindows {
  windows: PassWindow[];
  /** False when a pass bought as stated could not start on any day that the trip needs. */
  fitsPurchase: boolean;
}

/** All sensible ways to use a pass that runs without a break. */
export function windowsOf(
  definition: PassDefinition,
  timings: readonly TripTiming[],
  purchase: PassTripRequest['purchase'],
  startsOnPass: (journeyIndex: number) => boolean,
): PassWindows {
  const { product, terms } = definition;
  const { validity } = product;
  const periods = product.usagePeriods ?? [{ from: null, to: null }];
  const build = (bounds: StartBounds): PassWindow[] => {
    if (validity.kind === 'consecutive_hours') {
      return hourWindows(validity.hours, timings, periods, bounds, startsOnPass);
    }
    const days = validity.kind === 'consecutive_days' ? validity.days : 1;
    return dayWindows(days, timings, terms.dayRule, periods, bounds);
  };
  if (validity.kind === 'unknown') {
    return { windows: [], fitsPurchase: true };
  }
  const latest = latestStart(definition, purchase);
  const windows = build({
    earliest: dayNumber(purchase.date),
    latest: latest === null ? Number.POSITIVE_INFINITY : dayNumber(latest),
  });
  if (windows.length > 0) {
    return { windows, fitsPurchase: true };
  }
  const anyPurchase = build({
    earliest: Number.NEGATIVE_INFINITY,
    latest: Number.POSITIVE_INFINITY,
  });
  return { windows: anyPurchase, fitsPurchase: anyPurchase.length === 0 };
}

/** National holidays of Japan that do not fall on a weekend, for the years checked. */
const HOLIDAYS = new Set(
  `2026-01-01 2026-01-12 2026-02-11 2026-02-23 2026-03-20 2026-04-29 2026-05-04 2026-05-05
2026-05-06 2026-07-20 2026-08-11 2026-09-21 2026-09-22 2026-09-23 2026-10-12 2026-11-03 2026-11-23
2027-01-01 2027-01-11 2027-02-11 2027-02-23 2027-03-22 2027-04-29 2027-05-03 2027-05-04 2027-05-05
2027-07-19 2027-08-11 2027-09-20 2027-09-23 2027-10-11 2027-11-03 2027-11-23`.split(/\s+/),
);

/** `null` where the calendar of the operator may differ or was not checked. */
export function usageDayTypeOf(date: string): Exclude<PassPrice['usageDayType'], 'any'> | null {
  const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  if (weekday === 0 || weekday === 6 || HOLIDAYS.has(date)) {
    return 'saturday_holiday';
  }
  const monthDay = date.slice(5);
  const year = Number(date.slice(0, 4));
  const isTurnOfYear = monthDay >= '12-29' || monthDay <= '01-03';
  return isTurnOfYear || year < 2026 || year > 2027 ? null : 'weekday';
}

export type PriceResult =
  | { amountYen: number; price: PassPrice }
  | { amountYen: null; price: PassPrice | null; reason: string };

/** The price of the pass for a purchase and a first day of use. */
export function priceOf(
  { product }: PassDefinition,
  { purchase, traveller }: Pick<PassTripRequest, 'purchase' | 'traveller'>,
  startDate: string | null,
): PriceResult {
  const onSale = product.prices.filter(
    ({ travellerCategory, period }) =>
      travellerCategory === traveller.category && isWithin(period, purchase.date),
  );
  const byChannel = onSale.filter(
    ({ channel }) => channel === 'any' || purchase.channel === null || channel === purchase.channel,
  );
  const dayType = startDate === null ? null : usageDayTypeOf(startDate);
  const matching = byChannel.filter(
    ({ usageDayType }) => usageDayType === 'any' || dayType === null || usageDayType === dayType,
  );
  const [price = null] = matching;
  if (price === null) {
    const reason =
      onSale.length > 0
        ? 'No price is published for this sales channel.'
        : 'No verified price covers this purchase date.';
    return { amountYen: null, price: null, reason };
  }
  if (matching.some(({ amountYen }) => amountYen !== price.amountYen)) {
    const byDay = matching.some(({ usageDayType }) => usageDayType !== price.usageDayType);
    return {
      amountYen: null,
      price,
      reason: byDay
        ? 'The price differs between weekdays and holidays, and the day is not settled.'
        : 'The price differs by sales channel, and none was chosen.',
    };
  }
  return price.amountYen === null
    ? { amountYen: null, price, reason: 'No price is published for this traveller.' }
    : { amountYen: price.amountYen, price };
}
