/** GTFS adapter on the hand-written feed in `fixtures/gtfs-synthetic`; no real timetable. */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SkId, SourceRecord } from '@senkiro/contracts';
import { ServiceGraphIndex } from '@senkiro/domain-core';
import { describe, expect, it } from 'vitest';
import { convertGtfs, type GtfsOptions, parseGtfsCsv } from '../src/gtfs.ts';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'gtfs-synthetic');
const files = Object.fromEntries(
  readdirSync(DIR)
    .filter((name) => name.endsWith('.txt'))
    .map((name) => [name, readFileSync(path.join(DIR, name), 'utf8')]),
);
const source: SourceRecord = {
  id: 'sk:source:test:gtfs-synthetic',
  title: '合成 GTFS（测试用）',
  publisher: 'SENKIRO',
  url: null,
  retrievedAt: '2026-12-22',
  sourceDate: null,
  license: 'CC0 1.0',
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  commercialUse: 'yes',
  redistribution: 'yes',
  shareAlike: false,
  attributionText: 'SENKIRO 合成データ',
  notes: 'Invented for tests.',
};
const station = (slug: string): SkId<'station'> => `sk:station:test:${slug}`;
const options: GtfsOptions = {
  scope: 'test',
  source,
  dataNature: 'synthetic',
  stationIds: new Map([
    ['A', station('a')],
    ['B', station('b')],
    ['C', station('c')],
  ]),
  lineIds: new Map([['R1', ['sk:line:test:main'] as const]]),
  operatorIds: new Map([['SYN', 'sk:operator:test:syn'] as const]),
};

describe('parseGtfsCsv', () => {
  it('reads a BOM, CRLF, quoted commas, quotes and line breaks', () => {
    expect(parseGtfsCsv('\uFEFFa,b\r\n"1,2","x ""y""\nz"\r\n3,\r\n')).toEqual([
      { a: '1,2', b: 'x "y"\nz' },
      { a: '3', b: '' },
    ]);
  });

  it('stops on an open quote or surplus fields', () => {
    expect(() => parseGtfsCsv('a\n"1')).toThrow(/not closed/);
    expect(() => parseGtfsCsv('a\n1,2')).toThrow(/more fields/);
  });
});

describe('convertGtfs', () => {
  const result = convertGtfs(files, options);
  const graph = new ServiceGraphIndex(result.serviceGraph);

  it('builds a graph the domain index can answer from', () => {
    const [pattern] = graph.getServicePatternsForLine('sk:line:test:main');
    expect(pattern?.serviceCategory).toBe('架空本線 普通');
    // The parent station maps platform A1; the signal stop S is not a passenger stop.
    expect(graph.getStopTimesForTrip('sk:trip:test:t-001')).toMatchObject([
      { stationId: station('a'), arrivalTime: '05:03:00', platformNumber: '1' },
      { stationId: station('b'), departureTime: '05:06:30', platformNumber: null },
      { stationId: station('c'), departureTime: null, platformNumber: '2', sequence: 4 },
    ]);
  });

  it('discloses synthetic data on every trip', () => {
    for (const trip of result.serviceGraph.trips) {
      expect(trip.schedulePrecision).toBe('demo_synthetic');
      expect(graph.tripRequiresSyntheticDisclosure(trip.id)).toBe(true);
      expect(trip.provenance.sourceIds).toEqual([source.id]);
    }
    const official = convertGtfs(files, { ...options, dataNature: 'official' });
    expect(official.serviceGraph.trips[0]?.schedulePrecision).toBe('timetable');
  });

  it('takes a train number only from trip_short_name, never from trip_id', () => {
    expect(graph.getTrip('sk:trip:test:t-001')?.trainNumber).toBe('101M');
    expect(graph.getTrip('sk:trip:test:t-002')?.trainNumber).toBeNull();
    expect(graph.getTrip('sk:trip:test:t-001')?.direction).toBe('unknown');
  });

  it('keeps times past midnight and gives a Japanese trip_id a stable slug', () => {
    const trip = result.serviceGraph.trips.find((t) => t.externalIds.gtfsTrip === '深夜便');
    expect(trip?.id).toMatch(/^sk:trip:test:h-[0-9a-f]{16}$/);
    expect(graph.getStopTimesForTrip(trip?.id as SkId<'trip'>)[1]?.arrivalTime).toBe('24:10:00');
    expect(convertGtfs(files, options)).toEqual(result);
  });

  it('sets approximate times to null instead of showing them as exact', () => {
    expect(graph.getStopTimesForTrip('sk:trip:test:t-approx')[1]).toMatchObject({
      arrivalTime: null,
      departureTime: null,
    });
  });

  it('leaves out what it cannot represent and says why', () => {
    expect(result.issues.map((i) => [i.code, i.id])).toEqual([
      ['APPROXIMATE_TIMES', 't-approx'],
      ['INVALID_STOP_TIMES', 't-backwards'],
      ['FREQUENCY_BASED_TRIP', 't-headway'],
      ['UNKNOWN_CALENDAR', 't-nocal'],
      ['UNMAPPED_ROUTE', 'R2'],
      ['UNMAPPED_STOP', 'X'],
    ]);
    expect(result.serviceGraph.trips.map((t) => t.externalIds.gtfsTrip)).toEqual([
      't-001',
      't-002',
      't-approx',
      '深夜便',
    ]);
  });

  it('returns the calendars, including one made only of single dates', () => {
    expect(result.serviceGraph.calendars).toEqual(result.calendars);
    expect(result.calendars).toEqual([
      {
        calendarId: '平日',
        weekdays: [true, true, true, true, true, false, false],
        startDate: '2026-04-01',
        endDate: '2027-03-31',
        addedDates: [],
        removedDates: ['2026-05-04'],
      },
      {
        calendarId: '臨時',
        weekdays: Array(7).fill(false),
        startDate: null,
        endDate: null,
        addedDates: ['2026-08-15'],
        removedDates: [],
      },
    ]);
  });

  it.each([
    ['an unknown licence', { license: 'unknown' }],
    ['no attribution', { attributionText: ' ' }],
    ['no redistribution', { redistribution: 'no' as const }],
    ['unclear redistribution', { redistribution: 'unknown' as const }],
  ])('refuses a feed with %s', (_, over) => {
    expect(() => convertGtfs(files, { ...options, source: { ...source, ...over } })).toThrow(
      /licence|redistribution/,
    );
  });

  it('refuses a feed without a required file or column', () => {
    const { 'stops.txt': _, ...rest } = files;
    expect(() => convertGtfs(rest, options)).toThrow(/no stops\.txt/);
    expect(() => convertGtfs({ ...files, 'trips.txt': 'trip_id\nx' }, options)).toThrow(
      /trips\.txt has no column route_id/,
    );
  });
});
