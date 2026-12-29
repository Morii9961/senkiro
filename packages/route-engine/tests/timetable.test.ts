import type { SkId } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import {
  type Timetable,
  type TimetableCall,
  timetableCalendars,
  timetableSearch,
} from '../src/index.ts';

const id = (name: string): SkId<'station'> => `sk:station:jp:test-${name}`;
const call = (name: string, time: string): TimetableCall => [id(name), `${time}:00`, `${time}:00`];
const calendar = (calendarId: string, dayType: 'weekday' | 'saturday_holiday') => ({
  calendarId,
  dayType,
  weekdays: [false, false, false, false, false, false, false],
  startDate: null,
  endDate: null,
  addedDates: dayType === 'weekday' ? [] : ['2026-12-30'],
  removedDates: dayType === 'weekday' ? ['2026-12-30'] : [],
});

const data: Timetable = {
  operator: 'toei',
  operatorId: 'sk:operator:jp:toei',
  stations: { [id('a')]: 'A', [id('b')]: 'B', [id('c')]: 'C' },
  calendars: [calendar('week', 'weekday'), calendar('rest', 'saturday_holiday')],
  excludedDates: ['2026-12-31'],
  boards: [],
  trips: [
    {
      // Starts at B, goes round and calls at B again before C, like the Oedo line at Tochomae.
      id: 'loop',
      line: 'Loop',
      lineIds: ['sk:line:jp:loop'],
      calendarId: 'week',
      validFrom: null,
      stops: [call('b', '10:00'), call('a', '10:20'), call('b', '10:40'), call('c', '10:50')],
    },
  ],
};

describe('timetableSearch', () => {
  const search = timetableSearch(data);

  it('boards a loop train where it calls last before the destination', () => {
    const { services } = search(id('b'), '2026-12-28', '00:00', id('c'));
    expect(services.map(({ at, stops }) => [at, stops.length])).toEqual([['10:40:00', 2]]);
    expect(search(id('b'), '2026-12-28', '00:00', id('a')).services[0]?.at).toBe('10:00:00');
    // The board of the station itself keeps both departures.
    expect(search(id('b'), '2026-12-28', '00:00').services).toHaveLength(2);
  });

  it('names the last call of the train and the calendar it runs on', () => {
    const [service] = search(id('b'), '2026-12-28', '00:00', id('a')).services;
    expect(service).toMatchObject({ terminal: id('c'), calendarId: 'week', validFrom: null });
  });
});

describe('timetableCalendars', () => {
  const ids = (date: string) => timetableCalendars(data, date).map((c) => c.calendarId);

  it('follows weekdays, holidays and the added dates', () => {
    expect(ids('2026-12-28')).toEqual(['week']);
    expect(ids('2027-01-11')).toEqual(['rest']);
    expect(ids('2026-12-30')).toEqual(['rest']);
  });

  it('has none on a date without verified times', () => {
    expect(ids('2026-12-31')).toEqual([]);
  });
});
