/** Dates and clock times of a service day, which runs on past midnight (`24:32`). */
import type { ServiceCalendar } from '@senkiro/contracts';
import { dayTypeOf, type Timetable, timetableCalendars } from '@senkiro/route-engine';

export type DayKind = 'weekday' | 'saturday' | 'holiday' | 'saturday_holiday';

const DAY_MS = 86_400_000;
/** A search before this hour still means the trains of the evening before. */
const DAY_START = '04:00';
/** After this many days without a new check, a timetable may well have been revised. */
export const STALE_AFTER_DAYS = 90;

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** Service day and `HH:MM` on its clock for a calendar date and time. */
export function serviceMoment(date: string, time: string): { date: string; time: string } {
  return time < DAY_START
    ? { date: addDays(date, -1), time: `${Number(time.slice(0, 2)) + 24}${time.slice(2)}` }
    : { date, time };
}

/** Date and time in Japan now. */
export function japanNow(now: Date = new Date()): { date: string; time: string } {
  const iso = new Date(now.getTime() + 9 * 3_600_000).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

/** `24:32:00` → `0:32` of the next day. */
export function clockOf(time: string): { text: string; nextDay: boolean } {
  const hour = Number(time.slice(0, 2));
  return { text: `${hour % 24}${time.slice(2, 5)}`, nextDay: hour >= 24 };
}

function kindOf(calendar: ServiceCalendar): DayKind {
  const { dayType, weekdays } = calendar;
  if (dayType !== undefined && dayType !== 'daily') {
    return dayType;
  }
  if (weekdays[0]) {
    return 'weekday';
  }
  return weekdays[5] && weekdays[6] ? 'saturday_holiday' : weekdays[5] ? 'saturday' : 'holiday';
}

export interface ServiceDay {
  /** By calendar, as lines of one operator can divide the week differently. */
  kinds: ReadonlyMap<string, DayKind>;
  /** The New Year days have their own arrangement, which is known for some winters only. */
  newYear: 'verified' | 'unverified' | null;
  /** The operator published no train times for this date (special running). */
  excluded: boolean;
  /** After the last day the data was published for. */
  expired: boolean;
}

function isNewYear(date: string): boolean {
  const day = date.slice(5);
  return day >= '12-29' || day <= '01-03';
}

export function serviceDayOf(data: Timetable, date: string): ServiceDay {
  const winter = (day: string) =>
    day.slice(5, 7) === '12' ? day.slice(0, 4) : `${+day.slice(0, 4) - 1}`;
  const listed = [
    ...data.excludedDates,
    ...data.calendars.flatMap((calendar) => [...calendar.addedDates, ...calendar.removedDates]),
  ].some((day) => isNewYear(day) && winter(day) === winter(date));
  const ends = data.calendars.map((calendar) => calendar.endDate);
  return {
    kinds: new Map(timetableCalendars(data, date).map((c) => [c.calendarId, kindOf(c)])),
    newYear: isNewYear(date) ? (listed ? 'verified' : 'unverified') : null,
    excluded: data.excludedDates.includes(date),
    expired: ends.every((end) => end !== null && end < date),
  };
}

/** The next date of each kind of day from `date` on, that day included. */
export function nextDayOf(date: string, kind: 'weekday' | 'saturday' | 'holiday'): string | null {
  for (let days = 0; days < 14; days++) {
    const candidate = addDays(date, days);
    if (!isNewYear(candidate) && dayTypeOf(candidate) === kind) {
      return candidate;
    }
  }
  return null;
}
